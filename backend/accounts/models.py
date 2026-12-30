"""Account profile and idempotency models."""

import secrets
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import models
from django.utils import timezone

User = get_user_model()

TIMEZONE_CHOICES = [
    ("UTC", "UTC"),
    ("Asia/Dhaka", "Dhaka (UTC+6)"),
    ("America/New_York", "New York (EST/EDT)"),
    ("America/Chicago", "Chicago (CST/CDT)"),
    ("America/Los_Angeles", "Los Angeles (PST/PDT)"),
    ("Europe/London", "London (GMT/BST)"),
    ("Europe/Berlin", "Berlin (CET/CEST)"),
    ("Asia/Singapore", "Singapore (SGT)"),
    ("Asia/Tokyo", "Tokyo (JST)"),
]

THEME_CHOICES = [
    ("system", "System Default"),
    ("light", "Light Mode"),
    ("dark", "Dark Mode"),
]


def generate_permanent_uid() -> str:
    """Generate a unique 8-digit permanent numeric UID (e.g. 48291034)."""
    return str(secrets.randbelow(90_000_000) + 10_000_000)


class Profile(models.Model):
    SUBSCRIPTION_FREE = "free"
    SUBSCRIPTION_PREMIUM = "premium"
    SUBSCRIPTION_CHOICES = [
        (SUBSCRIPTION_FREE, "Free"),
        (SUBSCRIPTION_PREMIUM, "Premium"),
    ]

    FREE_TIER_TOKENS = 10
    PREMIUM_TIER_TOKENS = 100

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    uid = models.CharField(
        max_length=12,
        unique=True,
        default=generate_permanent_uid,
        editable=False,
        db_index=True,
    )
    telegram = models.CharField(max_length=100, blank=True, default="")
    phone = models.CharField(max_length=25, blank=True, default="")
    avatar = models.ImageField(upload_to="profile_pics/", blank=True, null=True)

    # Financial & Token Economy (mutated via select_for_update() services)
    balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="Available wallet balance in USDT",
    )
    subscription = models.CharField(
        max_length=16,
        choices=SUBSCRIPTION_CHOICES,
        default=SUBSCRIPTION_FREE,
        db_index=True,
    )
    subscription_start_date = models.DateTimeField(blank=True, null=True)
    subscription_end_date = models.DateTimeField(blank=True, null=True, db_index=True)
    tokens = models.PositiveIntegerField(default=FREE_TIER_TOKENS)
    max_tokens = models.PositiveIntegerField(default=FREE_TIER_TOKENS)

    # Preferences
    timezone = models.CharField(max_length=40, choices=TIMEZONE_CHOICES, default="UTC")
    theme_preference = models.CharField(max_length=16, choices=THEME_CHOICES, default="dark")
    auto_renew_subscription = models.BooleanField(default=False)
    auto_refill_tokens = models.BooleanField(default=False)
    email_notifications = models.BooleanField(default=True)
    push_notifications = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["subscription", "subscription_end_date"], name="idx_prof_sub_exp"),
        ]

    def __str__(self) -> str:
        return f"{self.user.username} ({self.uid})"

    @property
    def initial(self) -> str:
        if self.user.first_name:
            return self.user.first_name[0].upper()
        return self.user.username[0].upper()


class IdempotencyRecord(models.Model):
    """Stores idempotent API responses scoped per user + key to prevent duplicate mutations."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="idempotency_records")
    key = models.CharField(max_length=128)
    endpoint = models.CharField(max_length=128)
    status_code = models.PositiveSmallIntegerField(default=200)
    response_body = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "key", "endpoint"],
                name="uniq_idempotency_user_key_endpoint",
            )
        ]
        indexes = [
            models.Index(fields=["created_at"], name="idx_idemp_created"),
        ]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.endpoint}:{self.key}"


class NewsletterSubscriber(models.Model):
    """Stores landing page newsletter subscriptions."""

    email = models.EmailField(unique=True, db_index=True)
    subscribed_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-subscribed_at"]

    def __str__(self) -> str:
        return self.email


class DemoSandboxState(models.Model):
    """Singleton state tracking the periodic atomic Demo Sandbox reset window."""

    last_reset_at = models.DateTimeField(default=timezone.now)
    reset_count = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "Demo Sandbox State"
        verbose_name_plural = "Demo Sandbox State"

    def __str__(self) -> str:
        return f"DemoSandboxState(resets={self.reset_count}, last={self.last_reset_at:%Y-%m-%d %H:%M UTC})"

