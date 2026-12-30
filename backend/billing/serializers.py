"""Billing serializers."""

from decimal import Decimal

from rest_framework import serializers

from billing.models import PaymentHistory, SiteContent, SubscriptionSettings
from billing.services import sanitize_html


class PaymentHistorySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_uid = serializers.CharField(source="user.profile.uid", read_only=True)

    class Meta:
        model = PaymentHistory
        fields = [
            "payment_id",
            "user",
            "username",
            "user_email",
            "user_uid",
            "payment_type",
            "currency",
            "amount",
            "payment_method",
            "transaction_id",
            "status",
            "payment_note",
            "remark",
            "nowpayments_invoice_id",
            "nowpayments_payment_id",
            "invoice_url",
            "pay_currency",
            "actually_paid",
            "created_at",
            "last_updated",
        ]
        read_only_fields = fields


class ManualDepositSerializer(serializers.Serializer):
    transaction_id = serializers.CharField(max_length=120)
    amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("1.00"),
        required=False,
        allow_null=True,
    )
    payment_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class NowPaymentsDepositSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("5.00"))
    payment_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class AdminDepositReviewSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["approve", "reject"])
    amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
        required=False,
        allow_null=True,
    )
    remark = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class AdminManualCreditSerializer(serializers.Serializer):
    user_id = serializers.IntegerField(min_value=1)
    payment_type = serializers.ChoiceField(
        choices=[PaymentHistory.TYPE_BONUS, PaymentHistory.TYPE_DEPOSIT, PaymentHistory.TYPE_WITHDRAW],
        default=PaymentHistory.TYPE_BONUS,
    )
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    payment_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    remark = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class SubscriptionSettingsSerializer(serializers.ModelSerializer):
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = SubscriptionSettings
        fields = [
            "price",
            "discounted_price",
            "is_discounted",
            "effective_price",
            "free_tier_tokens",
            "premium_tier_tokens",
            "duration_days",
            "updated_at",
        ]

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", Decimal("10.00")))
        discounted = attrs.get("discounted_price", getattr(self.instance, "discounted_price", None))
        if discounted is not None and discounted >= price:
            raise serializers.ValidationError(
                {"discounted_price": "Discounted price must be lower than the regular price."}
            )
        return attrs


class SiteContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteContent
        fields = ["binance_pay_id", "deposit_instructions", "updated_at"]

    def validate_deposit_instructions(self, value: str) -> str:
        return sanitize_html(value)

