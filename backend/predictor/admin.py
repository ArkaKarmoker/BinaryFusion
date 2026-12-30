"""Modern Django Unfold admin for Predictions and Economic Calendar."""

from django.contrib import admin, messages
from django.http import HttpResponseRedirect
from django.urls import path
from unfold.admin import ModelAdmin

from predictor.models import EconomicCalendar, Prediction
from predictor.scraper import sync_economic_calendar


@admin.register(Prediction)
class PredictionAdmin(ModelAdmin):
    list_display = (
        "signal_id",
        "user",
        "asset",
        "timeframe",
        "direction",
        "confidence",
        "entry_price",
        "feedback",
        "created_at",
    )
    list_filter = ("direction", "timeframe", "asset_class", "feedback", "created_at")
    search_fields = ("signal_id", "user__username", "asset")
    readonly_fields = ("signal_id", "created_at", "impact_time")


@admin.register(EconomicCalendar)
class EconomicCalendarAdmin(ModelAdmin):
    list_display = ("__str__", "updated_at")
    readonly_fields = ("updated_at",)

    def get_urls(self):
        return [
            path("sync/", self.admin_site.admin_view(self.sync_view), name="predictor_calendar_sync"),
        ] + super().get_urls()

    def sync_view(self, request):
        res = sync_economic_calendar()
        if res.get("status") == "synced":
            self.message_user(request, f"Calendar synced ({res['count']} events).", messages.SUCCESS)
        else:
            self.message_user(request, "Calendar sync failed.", messages.ERROR)
        return HttpResponseRedirect("../")
