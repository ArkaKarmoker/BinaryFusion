"""Auth, Profile, Dashboard Stats, and Admin User API views."""

import logging
import secrets
from decimal import Decimal

import httpx
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.demo_sandbox import (
    DEMO_MAX_MANUAL_CREDIT,
    DEMO_MAX_TOTAL_USERS,
    DEMO_NEWSLETTER_SET,
    ensure_demo_fresh,
    is_demo_account,
    is_protected_demo_user,
    reset_demo_sandbox,
)
from accounts.models import NewsletterSubscriber, Profile
from accounts.permissions import HasValidCronSecret, IsAdminUserRole
from accounts.serializers import (
    AdminUserCreateSerializer,
    AdminUserUpdateSerializer,
    ChangePasswordSerializer,
    GoogleAuthSerializer,
    LoginSerializer,
    NewsletterSubscriberSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    PreferencesUpdateSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)
from billing.services import ensure_user_subscription_fresh

logger = logging.getLogger(__name__)
User = get_user_model()


def build_token_payload(user, request) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user, context={"request": request}).data,
    }


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "auth_register"

    @extend_schema(tags=["Auth"], request=RegisterSerializer, responses={201: UserSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(build_token_payload(user, request), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "auth_login"

    @extend_schema(tags=["Auth"], request=LoginSerializer, responses={200: UserSerializer})
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if is_demo_account(user) and ensure_demo_fresh():
            user.refresh_from_db()
            user.profile.refresh_from_db()
        ensure_user_subscription_fresh(user)
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return Response(build_token_payload(user, request), status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Auth"], summary="Logout and blacklist refresh token")
    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({"detail": "Signed out successfully."}, status=status.HTTP_200_OK)


class GoogleOAuthView(APIView):
    """Verify Google OAuth2 ID/Access token and issue BinaryFusion SimpleJWT tokens."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "auth_login"

    @extend_schema(tags=["Auth"], request=GoogleAuthSerializer)
    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        id_token = serializer.validated_data.get("id_token")
        access_token = serializer.validated_data.get("access_token")

        try:
            with httpx.Client(timeout=10.0) as client:
                if id_token:
                    resp = client.get(
                        "https://oauth2.googleapis.com/tokeninfo",
                        params={"id_token": id_token},
                    )
                    if resp.status_code != 200:
                        return Response(
                            {"detail": "Google token verification failed."},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                    info = resp.json()
                    if settings.GOOGLE_CLIENT_ID and info.get("aud") != settings.GOOGLE_CLIENT_ID:
                        return Response(
                            {"detail": "Invalid Google client audience."},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                else:
                    if settings.GOOGLE_CLIENT_ID:
                        ti = client.get(
                            "https://oauth2.googleapis.com/tokeninfo",
                            params={"access_token": access_token},
                        )
                        if ti.status_code != 200:
                            return Response(
                                {"detail": "Google token verification failed."},
                                status=status.HTTP_401_UNAUTHORIZED,
                            )
                        ti_data = ti.json()
                        token_aud = ti_data.get("aud") or ti_data.get("azp")
                        if token_aud != settings.GOOGLE_CLIENT_ID:
                            return Response(
                                {"detail": "Invalid Google client audience."},
                                status=status.HTTP_401_UNAUTHORIZED,
                            )
                    resp = client.get(
                        "https://www.googleapis.com/oauth2/v3/userinfo",
                        headers={"Authorization": f"Bearer {access_token}"},
                    )
                    if resp.status_code != 200:
                        return Response(
                            {"detail": "Google token verification failed."},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                    info = resp.json()
        except Exception as exc:
            logger.error("Google OAuth verification error: %s", exc)
            return Response(
                {"detail": "Unable to contact Google authentication service."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email = (info.get("email") or "").strip().lower()
        if not email:
            return Response({"detail": "Google account did not return an email."}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email).first()
        if not user:
            base_username = email.split("@")[0].replace(".", "_")[:24] or "trader"
            username = base_username
            while User.objects.filter(username__iexact=username).exists():
                username = f"{base_username}_{secrets.token_hex(2)}"
            user = User.objects.create_user(
                username=username,
                email=email,
                password=secrets.token_urlsafe(32),
                first_name=(info.get("given_name") or "").strip()[:150],
                last_name=(info.get("family_name") or "").strip()[:150],
            )
        elif not user.is_active:
            return Response({"detail": "This account has been suspended."}, status=status.HTTP_403_FORBIDDEN)

        ensure_user_subscription_fresh(user)
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return Response(build_token_payload(user, request), status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Account"], responses={200: UserSerializer})
    def get(self, request):
        if is_demo_account(request.user) and ensure_demo_fresh():
            request.user.refresh_from_db()
            request.user.profile.refresh_from_db()
        ensure_user_subscription_fresh(request.user)
        return Response(UserSerializer(request.user, context={"request": request}).data)


class ProfileUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(tags=["Account"], request=ProfileUpdateSerializer, responses={200: UserSerializer})
    def patch(self, request):
        serializer = ProfileUpdateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user = request.user
        if is_demo_account(user):
            if "username" in data and data["username"].strip().lower() != user.username.lower():
                return Response(
                    {"detail": "Demo Sandbox: Username cannot be changed on shared demo accounts."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if "email" in data and data["email"].strip().lower() != user.email.lower():
                return Response(
                    {"detail": "Demo Sandbox: Email cannot be changed on shared demo accounts."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if data.get("clear_avatar") or data.get("avatar") is not None:
                return Response(
                    {"detail": "Demo Sandbox: Demo profile photo cannot be changed or removed."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        profile, _ = Profile.objects.get_or_create(user=user)

        for field in ("first_name", "last_name", "username", "email"):
            if field in data:
                setattr(user, field, data[field])
        user.save()

        for field in ("telegram", "phone"):
            if field in data:
                setattr(profile, field, data[field])

        if data.get("clear_avatar"):
            if profile.avatar:
                profile.avatar.delete(save=False)
            profile.avatar = None
        elif "avatar" in data and data["avatar"] is not None:
            profile.avatar = data["avatar"]

        profile.save()
        return Response(UserSerializer(user, context={"request": request}).data)


class PreferencesUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Account"], request=PreferencesUpdateSerializer, responses={200: UserSerializer})
    def patch(self, request):
        serializer = PreferencesUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile, _ = Profile.objects.get_or_create(user=request.user)

        for field, value in serializer.validated_data.items():
            setattr(profile, field, value)
        profile.save()
        return Response(UserSerializer(request.user, context={"request": request}).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Account"], request=ChangePasswordSerializer)
    def post(self, request):
        if is_demo_account(request.user):
            return Response(
                {"detail": "Demo Sandbox: Password changes are disabled for shared demo accounts."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save()
        return Response({"detail": "Password updated successfully."}, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "password_reset"

    @extend_schema(tags=["Auth"], request=PasswordResetRequestSerializer)
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user and not is_protected_demo_user(user):
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}"
            try:
                send_mail(
                    subject="Reset your BinaryFusion password",
                    message=(
                        f"Hi {user.first_name or user.username},\n\n"
                        f"Use the link below to set a new password for your BinaryFusion account:\n"
                        f"{reset_link}\n\n"
                        f"If you did not request this, you can safely ignore this email."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except Exception as exc:
                logger.error("Password reset email failed for %s: %s", email, exc)

        # Always return generic 200 to prevent email enumeration
        return Response(
            {"detail": "If an account exists with that email, a password reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "password_reset"

    @extend_schema(tags=["Auth"], request=PasswordResetConfirmSerializer)
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        return Response({"detail": "Password has been reset successfully. You can now sign in."})


class DashboardStatsView(APIView):
    """Aggregated KPI metrics for the signed-in trader's dashboard."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Account"], summary="Get authenticated user dashboard KPIs")
    def get(self, request):
        from billing.models import PaymentHistory
        from predictor.models import Prediction
        from support.models import SupportTicket

        profile, _ = Profile.objects.get_or_create(user=request.user)
        user_predictions = Prediction.objects.filter(user=request.user)
        total_user_signals = user_predictions.count()
        total_platform_signals = Prediction.objects.count()
        liked_signals = user_predictions.filter(feedback=Prediction.FEEDBACK_LIKE).count()
        disliked_signals = user_predictions.filter(feedback=Prediction.FEEDBACK_DISLIKE).count()

        # User leaderboard rank
        ranked_users = (
            User.objects.annotate(pred_count=Count("predictions"))
            .order_by("-pred_count", "id")
            .values_list("id", flat=True)
        )
        ranked_ids = list(ranked_users)
        user_rank = (ranked_ids.index(request.user.id) + 1) if request.user.id in ranked_ids else len(ranked_ids)
        total_users = max(len(ranked_ids), 1)
        top_percentile = round(((total_users - user_rank + 1) / total_users) * 100, 1)

        total_deposited = (
            PaymentHistory.objects.filter(
                user=request.user,
                payment_type=PaymentHistory.TYPE_DEPOSIT,
                status=PaymentHistory.STATUS_SUCCESSFUL,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        open_tickets = SupportTicket.objects.filter(
            user=request.user,
            status__in=[SupportTicket.STATUS_OPEN, SupportTicket.STATUS_IN_PROGRESS],
        ).count()

        checks = [
            bool(request.user.first_name),
            bool(request.user.email),
            bool(profile.telegram),
            bool(profile.phone),
        ]
        profile_completion = int((sum(checks) / len(checks)) * 100)

        # Real 7-day daily signal counts
        from datetime import timedelta

        today = timezone.localdate()
        weekly_signals = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            day_count = user_predictions.filter(created_at__date=day).count()
            weekly_signals.append(
                {
                    "day": day.strftime("%a"),
                    "date": day.isoformat(),
                    "count": day_count,
                }
            )

        return Response(
            {
                "balance": str(profile.balance),
                "subscription": profile.subscription,
                "subscription_end_date": profile.subscription_end_date,
                "tokens": profile.tokens,
                "max_tokens": profile.max_tokens,
                "total_signals": total_user_signals,
                "total_platform_signals": total_platform_signals,
                "liked_signals": liked_signals,
                "disliked_signals": disliked_signals,
                "user_rank": user_rank,
                "total_users": total_users,
                "top_percentile": top_percentile,
                "total_deposited": str(total_deposited),
                "open_tickets": open_tickets,
                "profile_completion": profile_completion,
                "weekly_signals": weekly_signals,
            }
        )


class AdminOverviewView(APIView):
    """Executive KPIs for the built-in Next.js Admin Operations Console."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], summary="Admin platform overview metrics")
    def get(self, request):
        from billing.models import PaymentHistory
        from predictor.models import EconomicCalendar, Prediction
        from support.models import SupportTicket

        total_users = User.objects.count()
        premium_users = Profile.objects.filter(subscription=Profile.SUBSCRIPTION_PREMIUM).count()
        total_signals = Prediction.objects.count()
        pending_deposits = PaymentHistory.objects.filter(
            payment_type=PaymentHistory.TYPE_DEPOSIT,
            status=PaymentHistory.STATUS_PENDING,
        ).count()
        total_revenue = (
            PaymentHistory.objects.filter(
                payment_type__in=[PaymentHistory.TYPE_SUBSCRIPTION, PaymentHistory.TYPE_REFILL],
                status=PaymentHistory.STATUS_SUCCESSFUL,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        total_deposits_confirmed = (
            PaymentHistory.objects.filter(
                payment_type=PaymentHistory.TYPE_DEPOSIT,
                status=PaymentHistory.STATUS_SUCCESSFUL,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        open_tickets = SupportTicket.objects.filter(
            status__in=[SupportTicket.STATUS_OPEN, SupportTicket.STATUS_IN_PROGRESS]
        ).count()
        calendar = EconomicCalendar.objects.first()
        newsletter_count = NewsletterSubscriber.objects.filter(is_active=True).count()
        suspended_users = User.objects.filter(is_active=False).count()
        liked_signals = Prediction.objects.filter(feedback=Prediction.FEEDBACK_LIKE).count()
        disliked_signals = Prediction.objects.filter(feedback=Prediction.FEEDBACK_DISLIKE).count()

        from datetime import timedelta

        today = timezone.localdate()
        weekly_signals = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            weekly_signals.append(
                {
                    "day": day.strftime("%a"),
                    "date": day.isoformat(),
                    "count": Prediction.objects.filter(created_at__date=day).count(),
                }
            )

        return Response(
            {
                "total_users": total_users,
                "premium_users": premium_users,
                "suspended_users": suspended_users,
                "total_signals": total_signals,
                "liked_signals": liked_signals,
                "disliked_signals": disliked_signals,
                "pending_deposits": pending_deposits,
                "open_tickets": open_tickets,
                "newsletter_count": newsletter_count,
                "total_revenue": str(total_revenue),
                "total_deposits_confirmed": str(total_deposits_confirmed),
                "calendar_last_updated": calendar.updated_at if calendar else None,
                "calendar_event_count": len((calendar.data or {}).get("events", [])) if calendar else 0,
                "weekly_signals": weekly_signals,
            }
        )


class AdminUserListView(generics.ListCreateAPIView):
    permission_classes = [IsAdminUserRole]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminUserCreateSerializer
        return UserSerializer

    def get_queryset(self):
        qs = User.objects.select_related("profile").order_by("-date_joined")
        search = self.request.query_params.get("search", "").strip()
        subscription = self.request.query_params.get("subscription", "").strip()
        role = self.request.query_params.get("role", "").strip().upper()
        active = self.request.query_params.get("is_active", "").strip().lower()
        if search:
            qs = qs.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(profile__uid__icontains=search)
            )
        if subscription in (Profile.SUBSCRIPTION_FREE, Profile.SUBSCRIPTION_PREMIUM):
            qs = qs.filter(profile__subscription=subscription)
        if role == "ADMIN":
            qs = qs.filter(Q(is_staff=True) | Q(is_superuser=True))
        elif role == "TRADER":
            qs = qs.filter(is_staff=False, is_superuser=False)
        if active in ("true", "1"):
            qs = qs.filter(is_active=True)
        elif active in ("false", "0"):
            qs = qs.filter(is_active=False)
        return qs

    @extend_schema(tags=["Admin"], request=AdminUserCreateSerializer, responses={201: UserSerializer})
    def create(self, request, *args, **kwargs):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        from datetime import timedelta

        if is_demo_account(request.user):
            if data.get("is_staff"):
                return Response(
                    {"detail": "Demo Sandbox: Demo Admin cannot create new administrator accounts."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if User.objects.count() >= DEMO_MAX_TOTAL_USERS:
                return Response(
                    {"detail": "Demo Sandbox: Maximum demo user cap reached. Sandbox resets automatically every hour."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

        with transaction.atomic():
            user = User.objects.create_user(
                username=data["username"],
                email=data["email"],
                password=data["password"],
                first_name=data.get("first_name", ""),
                last_name=data.get("last_name", ""),
                is_staff=data.get("is_staff", False),
                is_active=data.get("is_active", True),
            )
            profile = Profile.objects.select_for_update().get(user=user)
            sub = data.get("subscription", Profile.SUBSCRIPTION_FREE)
            profile.subscription = sub
            profile.max_tokens = (
                Profile.PREMIUM_TIER_TOKENS if sub == Profile.SUBSCRIPTION_PREMIUM else Profile.FREE_TIER_TOKENS
            )
            profile.tokens = data.get("tokens", profile.max_tokens)
            profile.balance = data.get("balance", Decimal("0.00"))
            if sub == Profile.SUBSCRIPTION_PREMIUM:
                now = timezone.now()
                profile.subscription_start_date = now
                profile.subscription_end_date = now + timedelta(days=30)
            profile.save()

        user.refresh_from_db()
        return Response(UserSerializer(user, context={"request": request}).data, status=status.HTTP_201_CREATED)


class AdminUserDetailView(APIView):
    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], request=AdminUserUpdateSerializer, responses={200: UserSerializer})
    def patch(self, request, pk: int):
        from datetime import timedelta

        from billing.models import PaymentHistory

        target = generics.get_object_or_404(User.objects.select_related("profile"), pk=pk)
        serializer = AdminUserUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if is_demo_account(request.user):
            if data.get("is_staff") and not target.is_staff:
                return Response(
                    {"detail": "Demo Sandbox: Demo Admin cannot grant administrator privileges."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if is_protected_demo_user(target):
                if (
                    ("email" in data and data["email"].strip().lower() != target.email.lower())
                    or ("is_active" in data and data["is_active"] != target.is_active)
                    or ("is_staff" in data and data["is_staff"] != target.is_staff)
                    or bool(data.get("new_password"))
                ):
                    return Response(
                        {"detail": "Demo Sandbox: Core demo accounts cannot be suspended, demoted, or have credentials modified."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
            if "balance" in data and abs(data["balance"] - target.profile.balance) > DEMO_MAX_MANUAL_CREDIT:
                return Response(
                    {"detail": f"Demo Sandbox: Balance adjustments are capped at ±{DEMO_MAX_MANUAL_CREDIT:.2f} USDT."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if "email" in data:
            new_email = data["email"].strip().lower()
            if new_email != target.email.lower() and User.objects.filter(email__iexact=new_email).exclude(pk=target.pk).exists():
                return Response({"detail": "This email is already in use."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user_fields = []
            for field in ("first_name", "last_name"):
                if field in data:
                    setattr(target, field, data[field].strip())
                    user_fields.append(field)
            if "email" in data:
                target.email = data["email"].strip().lower()
                user_fields.append("email")
            if "is_active" in data and target.pk != request.user.pk:
                target.is_active = data["is_active"]
                user_fields.append("is_active")
            if "is_staff" in data and target.pk != request.user.pk:
                target.is_staff = data["is_staff"]
                user_fields.append("is_staff")
            if data.get("new_password"):
                target.set_password(data["new_password"])
                user_fields.append("password")
            if user_fields:
                target.save(update_fields=user_fields)

            profile = Profile.objects.select_for_update().get(user=target)
            old_balance = profile.balance

            if "telegram" in data:
                profile.telegram = data["telegram"].strip()
            if "phone" in data:
                profile.phone = data["phone"].strip()
            if "subscription" in data:
                prev_sub = profile.subscription
                profile.subscription = data["subscription"]
                if "max_tokens" not in data:
                    profile.max_tokens = (
                        Profile.PREMIUM_TIER_TOKENS
                        if data["subscription"] == Profile.SUBSCRIPTION_PREMIUM
                        else Profile.FREE_TIER_TOKENS
                    )
                if data["subscription"] == Profile.SUBSCRIPTION_PREMIUM and prev_sub != Profile.SUBSCRIPTION_PREMIUM:
                    now = timezone.now()
                    profile.subscription_start_date = now
                    if "subscription_end_date" not in data:
                        profile.subscription_end_date = now + timedelta(days=30)
                elif data["subscription"] == Profile.SUBSCRIPTION_FREE and "subscription_end_date" not in data:
                    profile.subscription_end_date = None
            if "subscription_end_date" in data:
                profile.subscription_end_date = data["subscription_end_date"]
            if "max_tokens" in data:
                profile.max_tokens = data["max_tokens"]
            if "tokens" in data:
                profile.tokens = data["tokens"]
            if "auto_renew_subscription" in data:
                profile.auto_renew_subscription = data["auto_renew_subscription"]
            if "auto_refill_tokens" in data:
                profile.auto_refill_tokens = data["auto_refill_tokens"]
            if "balance" in data:
                profile.balance = data["balance"]
                diff = profile.balance - old_balance
                if diff != Decimal("0.00"):
                    now = timezone.now()
                    PaymentHistory.objects.create(
                        user=target,
                        payment_type=PaymentHistory.TYPE_BONUS if diff > 0 else PaymentHistory.TYPE_WITHDRAW,
                        currency="USDT",
                        amount=abs(diff),
                        payment_method="Admin Adjustment",
                        transaction_id=f"ADJ-{target.pk}-{int(now.timestamp())}",
                        status=PaymentHistory.STATUS_SUCCESSFUL,
                        payment_note=data.get("balance_note", "").strip()
                        or f"Admin balance adjustment ({'+' if diff > 0 else '-'}{abs(diff):.2f} USDT)",
                        remark=f"Adjusted by {request.user.username}",
                        balance_applied=True,
                    )
            profile.save()

        target.refresh_from_db()
        return Response(UserSerializer(target, context={"request": request}).data)

    @extend_schema(tags=["Admin"], summary="Delete a user account")
    def delete(self, request, pk: int):
        target = generics.get_object_or_404(User, pk=pk)
        if target.pk == request.user.pk:
            return Response(
                {"detail": "You cannot delete your own administrator account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_demo_account(request.user) and is_protected_demo_user(target):
            return Response(
                {"detail": "Demo Sandbox: Core demo accounts are protected from deletion. You can create and delete new test accounts."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if target.is_superuser and not request.user.is_superuser:
            return Response(
                {"detail": "Only a superuser can delete another superuser account."},
                status=status.HTTP_403_FORBIDDEN,
            )
        username = target.username
        target.delete()
        return Response({"detail": f"Account '{username}' deleted."}, status=status.HTTP_200_OK)


class AdminNewsletterListView(generics.ListCreateAPIView):
    permission_classes = [IsAdminUserRole]
    serializer_class = NewsletterSubscriberSerializer

    def get_queryset(self):
        qs = NewsletterSubscriber.objects.all().order_by("-subscribed_at")
        search = self.request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(email__icontains=search)
        return qs

    def create(self, request, *args, **kwargs):
        email = (request.data.get("email") or "").strip().lower()
        if not email or "@" not in email or "." not in email.split("@")[-1]:
            return Response({"detail": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
        obj, created = NewsletterSubscriber.objects.get_or_create(email=email, defaults={"is_active": True})
        if not created and not obj.is_active:
            obj.is_active = True
            obj.save(update_fields=["is_active"])
        return Response(
            NewsletterSubscriberSerializer(obj).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class AdminNewsletterDetailView(generics.DestroyAPIView):
    permission_classes = [IsAdminUserRole]
    queryset = NewsletterSubscriber.objects.all()
    serializer_class = NewsletterSubscriberSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if is_demo_account(request.user) and instance.email.lower() in DEMO_NEWSLETTER_SET:
            return Response(
                {"detail": "Demo Sandbox: Core demo newsletter subscribers are protected from deletion."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)


class AdminResetDemoSandboxView(APIView):
    """Allow an administrator to restore all demo accounts & seed data to pristine state."""

    permission_classes = [IsAdminUserRole]
    throttle_scope = "demo_reset"

    @extend_schema(tags=["Admin"], summary="Reset Demo Sandbox data now")
    def post(self, request):
        summary = reset_demo_sandbox(seed_calendar_fallback=True)
        return Response(summary, status=status.HTTP_200_OK)


class CronResetDemoSandboxView(APIView):
    """Secret-protected hourly cron endpoint to auto-reset the Demo Sandbox."""

    permission_classes = [HasValidCronSecret]
    authentication_classes = []

    @extend_schema(tags=["System"], summary="Scheduled hourly Demo Sandbox reset")
    def post(self, request):
        summary = reset_demo_sandbox(seed_calendar_fallback=True)
        return Response(summary, status=status.HTTP_200_OK)


class NewsletterSubscribeView(APIView):
    """Public newsletter subscription endpoint."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "newsletter"

    @extend_schema(tags=["Account"], summary="Subscribe email to BinaryFusion release & market updates")
    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email or "@" not in email or "." not in email.split("@")[-1]:
            return Response({"detail": "Please enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
        _, created = NewsletterSubscriber.objects.get_or_create(email=email, defaults={"is_active": True})
        msg = (
            "Subscribed! You'll receive BinaryFusion algorithm updates and insights."
            if created
            else "You're already subscribed to BinaryFusion updates."
        )
        return Response({"detail": msg, "email": email}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

