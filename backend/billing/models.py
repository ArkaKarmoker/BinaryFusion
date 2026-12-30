"""Billing, wallet ledger, subscription settings, and dynamic site content models."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import models

User = get_user_model()


class PaymentHistory(models.Model):
    TYPE_DEPOSIT = "deposit"
    TYPE_SUBSCRIPTION = "subscription"
    TYPE_WITHDRAW = "withdraw"
    TYPE_BONUS = "bonus"
    TYPE_REFILL = "refill"
    PAYMENT_TYPE_CHOICES = [
        (TYPE_DEPOSIT, "Deposit"),
        (TYPE_SUBSCRIPTION, "Subscription"),
        (TYPE_WITHDRAW, "Withdraw"),
        (TYPE_BONUS, "Bonus"),
        (TYPE_REFILL, "Token Refill"),
    ]

    STATUS_PENDING = "pending"
    STATUS_SUCCESSFUL = "successful"
    STATUS_CANCELLED = "cancelled"
    STATUS_PARTIALLY_PAID = "partially_paid"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_SUCCESSFUL, "Successful"),
        (STATUS_CANCELLED, "Cancelled"),
        (STATUS_PARTIALLY_PAID, "Partially Paid"),
    ]

    payment_id = models.AutoField(primary_key=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="payment_history")
    payment_type = models.CharField(max_length=20, choices=PAYMENT_TYPE_CHOICES, db_index=True)
    currency = models.CharField(max_length=12, default="USDT")
    amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    payment_method = models.CharField(max_length=50, default="Binance Pay")
    transaction_id = models.CharField(max_length=120, blank=True, default="", db_index=True)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )
    payment_note = models.TextField(blank=True, default="")
    remark = models.TextField(blank=True, default="")

    # NOWPayments metadata
    nowpayments_invoice_id = models.CharField(max_length=120, blank=True, default="")
    nowpayments_payment_id = models.CharField(max_length=120, blank=True, default="")
    invoice_url = models.URLField(max_length=500, blank=True, default="")
    pay_currency = models.CharField(max_length=32, blank=True, default="")
    actually_paid = models.DecimalField(max_digits=18, decimal_places=6, null=True, blank=True)

    # Idempotency guard so a confirmed payment can never credit/debit balance twice
    balance_applied = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    last_updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Payment History"
        verbose_name_plural = "Payment Histories"
        indexes = [
            models.Index(fields=["user", "-created_at"], name="idx_pay_user_created"),
            models.Index(fields=["status", "-created_at"], name="idx_pay_status_created"),
        ]

    def __str__(self) -> str:
        return f"PAY-{self.payment_id} ({self.user.username} - {self.payment_type} - {self.status})"


class SubscriptionSettings(models.Model):
    price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("10.00"))
    discounted_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_discounted = models.BooleanField(default=False)
    free_tier_tokens = models.PositiveIntegerField(default=10)
    premium_tier_tokens = models.PositiveIntegerField(default=100)
    duration_days = models.PositiveIntegerField(default=30)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Subscription Settings"
        verbose_name_plural = "Subscription Settings"

    def clean(self):
        super().clean()
        if self.discounted_price is not None and self.discounted_price >= self.price:
            raise ValidationError(
                {"discounted_price": "Discounted price must be less than the regular price."}
            )

    @property
    def effective_price(self) -> Decimal:
        if self.is_discounted and self.discounted_price is not None:
            return self.discounted_price
        return self.price

    @classmethod
    def get_solo(cls) -> "SubscriptionSettings":
        obj = cls.objects.first()
        if obj is None:
            obj = cls.objects.create(
                price=Decimal("10.00"),
                discounted_price=Decimal("5.00"),
                is_discounted=True,
                free_tier_tokens=10,
                premium_tier_tokens=100,
                duration_days=30,
            )
        return obj

    def __str__(self) -> str:
        return f"Subscription Plan (${self.effective_price} USDT)"


class SiteContent(models.Model):
    binance_pay_id = models.CharField(max_length=64, default="DEMO-BINANCE-PAY", blank=True)
    deposit_instructions = models.TextField(
        default=(
            "<ol>"
            "<li>Open Binance App and navigate to <strong>Binance Pay → Send</strong>.</li>"
            "<li>Scan the QR code or enter our official Binance Pay ID.</li>"
            "<li>Send your desired amount in <strong>USDT</strong> (minimum 5 USDT).</li>"
            "<li>Copy the Binance Order ID / Transaction ID and submit it below for verification.</li>"
            "</ol>"
        )
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site Content Setting"
        verbose_name_plural = "Site Content Settings"

    @classmethod
    def get_solo(cls) -> "SiteContent":
        obj = cls.objects.first()
        if obj is None:
            obj = cls.objects.create()
        return obj

    def __str__(self) -> str:
        return "Site Content Settings"

