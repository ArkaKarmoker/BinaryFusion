"""Modern Django Unfold admin for Billing models."""

from django.contrib import admin
from unfold.admin import ModelAdmin

from billing.models import PaymentHistory, SiteContent, SubscriptionSettings


@admin.register(PaymentHistory)
class PaymentHistoryAdmin(ModelAdmin):
    list_display = (
        "payment_id",
        "user",
        "payment_type",
        "amount",
        "currency",
        "payment_method",
        "transaction_id",
        "status",
        "balance_applied",
        "created_at",
    )
    list_filter = ("payment_type", "status", "payment_method", "balance_applied", "created_at")
    search_fields = ("user__username", "user__email", "transaction_id", "nowpayments_invoice_id")
    readonly_fields = ("created_at", "last_updated", "balance_applied")


@admin.register(SubscriptionSettings)
class SubscriptionSettingsAdmin(ModelAdmin):
    list_display = ("price", "discounted_price", "is_discounted", "free_tier_tokens", "premium_tier_tokens", "duration_days")

    def has_add_permission(self, request):
        return not SubscriptionSettings.objects.exists()


@admin.register(SiteContent)
class SiteContentAdmin(ModelAdmin):
    list_display = ("binance_pay_id", "updated_at")

    def has_add_permission(self, request):
        return not SiteContent.objects.exists()

