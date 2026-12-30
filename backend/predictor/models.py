"""Prediction history and economic calendar models."""

import secrets

from django.contrib.auth import get_user_model
from django.db import models
from django.utils import timezone

User = get_user_model()


def generate_signal_id() -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    suffix = secrets.token_hex(3).upper()
    return f"BFA-{stamp}-{suffix}"


class Prediction(models.Model):
    DIRECTION_UP = "UP"
    DIRECTION_DOWN = "DOWN"
    DIRECTION_NEUTRAL = "NEUTRAL"
    DIRECTION_CHOICES = [
        (DIRECTION_UP, "Bullish (UP)"),
        (DIRECTION_DOWN, "Bearish (DOWN)"),
        (DIRECTION_NEUTRAL, "Neutral"),
    ]

    TIMEFRAME_CHOICES = [
        ("5m", "5 Minutes"),
        ("15m", "15 Minutes"),
        ("1h", "1 Hour"),
    ]

    FEEDBACK_LIKE = "LIKE"
    FEEDBACK_DISLIKE = "DISLIKE"
    FEEDBACK_CHOICES = [
        (FEEDBACK_LIKE, "Like"),
        (FEEDBACK_DISLIKE, "Dislike"),
    ]

    signal_id = models.CharField(
        max_length=40,
        unique=True,
        default=generate_signal_id,
        editable=False,
        db_index=True,
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="predictions")
    asset = models.CharField(max_length=32, db_index=True)
    asset_class = models.CharField(max_length=24, default="CRYPTO")
    timeframe = models.CharField(max_length=10, choices=TIMEFRAME_CHOICES, default="5m")
    direction = models.CharField(max_length=16, choices=DIRECTION_CHOICES, db_index=True)
    confidence = models.PositiveSmallIntegerField(default=50)

    entry_price = models.DecimalField(max_digits=18, decimal_places=6, null=True, blank=True)
    stop_loss = models.DecimalField(max_digits=18, decimal_places=6, null=True, blank=True)
    take_profit = models.DecimalField(max_digits=18, decimal_places=6, null=True, blank=True)
    risk_reward = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    consensus = models.JSONField(default=dict)
    indicators = models.JSONField(default=list)
    ai_reasoning = models.TextField(blank=True, default="")
    data_source = models.CharField(max_length=32, default="binance")

    feedback = models.CharField(max_length=10, choices=FEEDBACK_CHOICES, null=True, blank=True)
    impact_time = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"], name="idx_pred_user_created"),
            models.Index(fields=["asset", "-created_at"], name="idx_pred_asset_created"),
        ]

    def __str__(self) -> str:
        return f"{self.signal_id} · {self.asset} ({self.timeframe}) → {self.direction}"


class EconomicCalendar(models.Model):
    updated_at = models.DateTimeField(auto_now=True)
    data = models.JSONField(default=dict)

    class Meta:
        verbose_name = "Economic Calendar"
        verbose_name_plural = "Economic Calendar"

    def __str__(self) -> str:
        count = len((self.data or {}).get("events", []))
        return f"Economic Calendar ({count} events · Updated {self.updated_at:%Y-%m-%d %H:%M} UTC)"
