"""Serializers for authentication, profile management, and admin user listing."""

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from accounts.demo_sandbox import get_demo_next_reset_at, is_demo_account
from accounts.models import THEME_CHOICES, TIMEZONE_CHOICES, NewsletterSubscriber, Profile

User = get_user_model()


class ProfileSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()
    initial = serializers.CharField(read_only=True)

    class Meta:
        model = Profile
        fields = [
            "uid",
            "telegram",
            "phone",
            "avatar_url",
            "initial",
            "balance",
            "subscription",
            "subscription_start_date",
            "subscription_end_date",
            "tokens",
            "max_tokens",
            "timezone",
            "theme_preference",
            "auto_renew_subscription",
            "auto_refill_tokens",
            "email_notifications",
            "push_notifications",
        ]
        read_only_fields = [
            "uid",
            "balance",
            "subscription",
            "subscription_start_date",
            "subscription_end_date",
            "tokens",
            "max_tokens",
        ]

    def get_avatar_url(self, obj: Profile) -> str | None:
        if not obj.avatar:
            return None
        request = self.context.get("request")
        url = obj.avatar.url
        if request and not url.startswith("http"):
            return request.build_absolute_uri(url)
        return url


class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    role = serializers.SerializerMethodField()
    is_demo = serializers.SerializerMethodField()
    demo_next_reset_at = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_staff",
            "is_superuser",
            "is_active",
            "role",
            "is_demo",
            "demo_next_reset_at",
            "date_joined",
            "last_login",
            "profile",
        ]
        read_only_fields = ["id", "is_staff", "is_superuser", "date_joined", "last_login"]

    def get_role(self, obj) -> str:
        return "ADMIN" if (obj.is_staff or obj.is_superuser) else "TRADER"

    def get_is_demo(self, obj) -> bool:
        return is_demo_account(obj)

    def get_demo_next_reset_at(self, obj) -> str | None:
        return get_demo_next_reset_at() if is_demo_account(obj) else None


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, required=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    username = serializers.CharField(max_length=150, required=True)
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["first_name"].strip(),
            last_name=validated_data.get("last_name", "").strip(),
        )
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text="Username or email address")
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs["identifier"].strip()
        password = attrs["password"]

        user_obj = (
            User.objects.filter(email__iexact=identifier).first()
            or User.objects.filter(username__iexact=identifier).first()
        )
        username = user_obj.username if user_obj else identifier
        user = authenticate(username=username, password=password)
        if not user:
            raise serializers.ValidationError({"detail": "Invalid username/email or password."})
        if not user.is_active:
            raise serializers.ValidationError({"detail": "This account has been suspended."})
        attrs["user"] = user
        return attrs


class GoogleAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField(required=False, allow_blank=True)
    access_token = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if not attrs.get("id_token") and not attrs.get("access_token"):
            raise serializers.ValidationError("Either id_token or access_token is required.")
        return attrs


class ProfileUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    username = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(required=False)
    telegram = serializers.CharField(max_length=100, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=25, required=False, allow_blank=True)
    avatar = serializers.ImageField(required=False, allow_null=True)
    clear_avatar = serializers.BooleanField(required=False, default=False)

    def validate_avatar(self, value):
        if value is None:
            return value
        max_bytes = 3 * 1024 * 1024  # 3 MB
        if value.size > max_bytes:
            raise serializers.ValidationError("Profile photo must be 3 MB or smaller.")
        content_type = getattr(value, "content_type", "") or ""
        if content_type and content_type.lower() not in {"image/jpeg", "image/jpg", "image/png", "image/webp"}:
            raise serializers.ValidationError("Unsupported image format. Use JPG, PNG, or WebP.")
        return value

    def validate_username(self, value: str) -> str:
        user = self.context["request"].user
        cleaned = value.strip()
        if cleaned.lower() != user.username.lower() and User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_email(self, value: str) -> str:
        user = self.context["request"].user
        cleaned = value.strip().lower()
        if cleaned != user.email.lower() and User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("This email is already in use.")
        return cleaned


class PreferencesUpdateSerializer(serializers.Serializer):
    timezone = serializers.ChoiceField(choices=TIMEZONE_CHOICES, required=False)
    theme_preference = serializers.ChoiceField(choices=THEME_CHOICES, required=False)
    auto_renew_subscription = serializers.BooleanField(required=False)
    auto_refill_tokens = serializers.BooleanField(required=False)
    email_notifications = serializers.BooleanField(required=False)
    push_notifications = serializers.BooleanField(required=False)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        if attrs["new_password"] != attrs["confirm_new_password"]:
            raise serializers.ValidationError({"confirm_new_password": "New passwords do not match."})
        validate_password(attrs["new_password"], user=user)
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_new_password"]:
            raise serializers.ValidationError({"confirm_new_password": "Passwords do not match."})
        try:
            user_id = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=user_id)
        except Exception as exc:
            raise serializers.ValidationError({"uid": "Invalid password reset link."}) from exc

        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError({"token": "Reset token is invalid or expired."})

        validate_password(attrs["new_password"], user=user)
        attrs["user"] = user
        return attrs


class AdminUserCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    is_staff = serializers.BooleanField(required=False, default=False)
    is_active = serializers.BooleanField(required=False, default=True)
    subscription = serializers.ChoiceField(choices=Profile.SUBSCRIPTION_CHOICES, required=False, default=Profile.SUBSCRIPTION_FREE)
    tokens = serializers.IntegerField(min_value=0, max_value=100000, required=False, default=10)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, required=False, default="0.00")

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("Username already exists.")
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("Email already exists.")
        return cleaned


class AdminUserUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(required=False)
    telegram = serializers.CharField(max_length=100, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    is_active = serializers.BooleanField(required=False)
    is_staff = serializers.BooleanField(required=False)
    subscription = serializers.ChoiceField(choices=Profile.SUBSCRIPTION_CHOICES, required=False)
    subscription_end_date = serializers.DateTimeField(required=False, allow_null=True)
    tokens = serializers.IntegerField(min_value=0, max_value=100000, required=False)
    max_tokens = serializers.IntegerField(min_value=1, max_value=100000, required=False)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, required=False)
    auto_renew_subscription = serializers.BooleanField(required=False)
    auto_refill_tokens = serializers.BooleanField(required=False)
    new_password = serializers.CharField(write_only=True, min_length=8, required=False, allow_blank=True)
    balance_note = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["id", "email", "is_active", "subscribed_at"]
        read_only_fields = ["id", "subscribed_at"]
