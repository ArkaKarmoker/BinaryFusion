"""Billing, NOWPayments IPN, subscription, and admin deposit views."""

import json
import logging

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.demo_sandbox import DEMO_MAX_MANUAL_CREDIT, is_demo_account
from accounts.models import IdempotencyRecord, Profile
from accounts.permissions import HasValidCronSecret, IsAdminUserRole
from accounts.serializers import UserSerializer
from billing.models import PaymentHistory, SiteContent, SubscriptionSettings
from billing.serializers import (
    AdminDepositReviewSerializer,
    AdminManualCreditSerializer,
    ManualDepositSerializer,
    NowPaymentsDepositSerializer,
    PaymentHistorySerializer,
    SiteContentSerializer,
    SubscriptionSettingsSerializer,
)
from billing.services import (
    BillingError,
    check_expired_subscriptions,
    create_nowpayments_invoice,
    process_nowpayments_ipn,
    review_manual_deposit,
    submit_manual_deposit,
    subscribe_or_refill_premium,
    verify_nowpayments_signature,
)

logger = logging.getLogger(__name__)


class PublicBillingConfigView(APIView):
    """Public pricing & deposit info for Landing Page and Billing Tab."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(tags=["Billing"], summary="Get public subscription pricing and deposit instructions")
    def get(self, request):
        sub_settings = SubscriptionSettings.get_solo()
        site_content = SiteContent.get_solo()
        return Response(
            {
                "subscription": SubscriptionSettingsSerializer(sub_settings).data,
                "site_content": SiteContentSerializer(site_content).data,
            }
        )


class PaymentHistoryListView(generics.ListAPIView):
    serializer_class = PaymentHistorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return PaymentHistory.objects.none()
        qs = PaymentHistory.objects.filter(user=self.request.user).select_related("user", "user__profile")
        status_filter = self.request.query_params.get("status", "").strip()
        type_filter = self.request.query_params.get("payment_type", "").strip()
        search = self.request.query_params.get("search", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if type_filter:
            qs = qs.filter(payment_type=type_filter)
        if search:
            qs = qs.filter(
                Q(transaction_id__icontains=search)
                | Q(payment_method__icontains=search)
                | Q(payment_note__icontains=search)
            )
        return qs


class SubscribePremiumView(APIView):
    """Activate or refill Premium subscription using internal wallet USDT balance (idempotent)."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "deposit_create"

    @extend_schema(tags=["Billing"], summary="Subscribe to or refill Premium plan from USDT balance")
    def post(self, request):
        idem_key = request.headers.get("Idempotency-Key", "").strip()
        if idem_key:
            existing = IdempotencyRecord.objects.filter(
                user=request.user,
                key=idem_key,
                endpoint="billing:subscribe",
            ).first()
            if existing:
                return Response(
                    existing.response_body,
                    status=existing.status_code,
                    headers={"X-Idempotent-Replayed": "true"},
                )

        try:
            _, payment = subscribe_or_refill_premium(request.user, is_auto=False)
        except BillingError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        request.user.refresh_from_db()
        body = {
            "detail": "Premium subscription activated successfully.",
            "payment": PaymentHistorySerializer(payment).data,
            "user": UserSerializer(request.user, context={"request": request}).data,
        }

        if idem_key:
            IdempotencyRecord.objects.get_or_create(
                user=request.user,
                key=idem_key,
                endpoint="billing:subscribe",
                defaults={"status_code": 200, "response_body": body},
            )
        return Response(body, status=status.HTTP_200_OK)


class ManualDepositCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "deposit_create"

    @extend_schema(tags=["Billing"], request=ManualDepositSerializer, responses={201: PaymentHistorySerializer})
    def post(self, request):
        serializer = ManualDepositSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payment = submit_manual_deposit(
                user=request.user,
                transaction_id=serializer.validated_data["transaction_id"],
                amount=serializer.validated_data.get("amount"),
                payment_note=serializer.validated_data.get("payment_note", ""),
            )
        except BillingError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(
            {
                "detail": "Deposit request submitted. Awaiting administrator verification.",
                "payment": PaymentHistorySerializer(payment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class NowPaymentsDepositCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "deposit_create"

    @extend_schema(tags=["Billing"], request=NowPaymentsDepositSerializer)
    def post(self, request):
        serializer = NowPaymentsDepositSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payment, invoice_url = create_nowpayments_invoice(
                user=request.user,
                amount=serializer.validated_data["amount"],
                payment_note=serializer.validated_data.get("payment_note", ""),
            )
        except BillingError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(
            {
                "detail": "NOWPayments invoice created.",
                "invoice_url": invoice_url,
                "payment": PaymentHistorySerializer(payment).data,
            },
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_exempt, name="dispatch")
class NowPaymentsIPNView(APIView):
    """HMAC-SHA512 verified, idempotent webhook endpoint for NOWPayments IPN callbacks."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Billing"], summary="NOWPayments IPN Webhook Receiver")
    def post(self, request):
        sig = request.headers.get("x-nowpayments-sig", "")
        try:
            payload = json.loads(request.body.decode("utf-8"))
        except Exception:
            return Response({"detail": "Invalid JSON body."}, status=status.HTTP_400_BAD_REQUEST)

        if not verify_nowpayments_signature(payload, sig):
            logger.warning("Rejected NOWPayments IPN with invalid signature.")
            return Response({"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payment = process_nowpayments_ipn(payload)
        except BillingError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response({"status": "ok", "payment_id": payment.payment_id}, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Admin Billing & Scheduled Cron Views
# ---------------------------------------------------------------------------
class AdminPaymentListView(generics.ListAPIView):
    permission_classes = [IsAdminUserRole]
    serializer_class = PaymentHistorySerializer

    def get_queryset(self):
        qs = PaymentHistory.objects.select_related("user", "user__profile").order_by("-created_at")
        status_filter = self.request.query_params.get("status", "").strip()
        type_filter = self.request.query_params.get("payment_type", "").strip()
        search = self.request.query_params.get("search", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if type_filter:
            qs = qs.filter(payment_type=type_filter)
        if search:
            qs = qs.filter(
                Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(transaction_id__icontains=search)
            )
        return qs


class AdminDepositReviewView(APIView):
    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], request=AdminDepositReviewSerializer, responses={200: PaymentHistorySerializer})
    def post(self, request, payment_id: int):
        serializer = AdminDepositReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payment = review_manual_deposit(
                payment_id=payment_id,
                decision=serializer.validated_data["decision"],
                amount=serializer.validated_data.get("amount"),
                remark=serializer.validated_data.get("remark", ""),
            )
        except PaymentHistory.DoesNotExist:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        except BillingError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(PaymentHistorySerializer(payment).data)


class AdminBillingConfigUpdateView(APIView):
    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], summary="Update subscription pricing and deposit instructions")
    def patch(self, request):
        if is_demo_account(request.user):
            return Response(
                {"detail": "Demo Sandbox: Global pricing and billing configuration is read-only for Demo Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )
        sub_settings = SubscriptionSettings.get_solo()
        site_content = SiteContent.get_solo()

        if "subscription" in request.data:
            sub_ser = SubscriptionSettingsSerializer(
                sub_settings, data=request.data["subscription"], partial=True
            )
            sub_ser.is_valid(raise_exception=True)
            sub_ser.save()

        if "site_content" in request.data:
            content_ser = SiteContentSerializer(
                site_content, data=request.data["site_content"], partial=True
            )
            content_ser.is_valid(raise_exception=True)
            content_ser.save()

        return Response(
            {
                "subscription": SubscriptionSettingsSerializer(sub_settings).data,
                "site_content": SiteContentSerializer(site_content).data,
            }
        )


class AdminManualCreditView(APIView):
    """Issue a direct bonus, deposit credit, or debit adjustment to any trader atomically."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], request=AdminManualCreditSerializer, responses={201: PaymentHistorySerializer})
    def post(self, request):
        serializer = AdminManualCreditSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user_model = get_user_model()
        target = generics.get_object_or_404(user_model, pk=data["user_id"])
        amount = data["amount"]
        ptype = data["payment_type"]

        if is_demo_account(request.user) and amount > DEMO_MAX_MANUAL_CREDIT:
            return Response(
                {"detail": f"Demo Sandbox: Manual wallet credits/debits are capped at {DEMO_MAX_MANUAL_CREDIT:.2f} USDT."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            profile = Profile.objects.select_for_update().get(user=target)
            if ptype == PaymentHistory.TYPE_WITHDRAW:
                if profile.balance < amount:
                    return Response(
                        {"detail": f"User only has {profile.balance:.2f} USDT available to debit."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                profile.balance -= amount
                prefix = "ADM-DEBIT"
                default_note = f"Admin wallet debit (-{amount:.2f} USDT)"
            else:
                profile.balance += amount
                prefix = "ADM-BONUS" if ptype == PaymentHistory.TYPE_BONUS else "ADM-DEP"
                default_note = f"Admin {ptype} credit (+{amount:.2f} USDT)"
            profile.save(update_fields=["balance", "updated_at"])

            now = timezone.now()
            payment = PaymentHistory.objects.create(
                user=target,
                payment_type=ptype,
                currency="USDT",
                amount=amount,
                payment_method="Admin Console",
                transaction_id=f"{prefix}-{target.pk}-{int(now.timestamp())}",
                status=PaymentHistory.STATUS_SUCCESSFUL,
                payment_note=data.get("payment_note", "").strip() or default_note,
                remark=data.get("remark", "").strip() or f"Issued by {request.user.username}",
                balance_applied=True,
            )

        return Response(PaymentHistorySerializer(payment).data, status=status.HTTP_201_CREATED)


class AdminRunSubscriptionCheckView(APIView):
    """Allow an administrator to run the expired subscription & auto-renewal sweep on demand."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], summary="Run subscription expiry & auto-renewal check now")
    def post(self, request):
        summary = check_expired_subscriptions()
        return Response(summary, status=status.HTTP_200_OK)


class CronCheckSubscriptionsView(APIView):
    """Secret-protected daily cron endpoint invoked by GitHub Actions."""

    permission_classes = [HasValidCronSecret]
    authentication_classes = []

    @extend_schema(tags=["System"], summary="Run daily subscription expiry & auto-renewal job")
    def post(self, request):
        summary = check_expired_subscriptions()
        return Response(summary, status=status.HTTP_200_OK)

