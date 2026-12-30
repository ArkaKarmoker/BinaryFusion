"""Predictor URLs under /api/v1/predictor/."""

from django.urls import path

from predictor.views import (
    AdminPredictionDetailView,
    AdminPredictionListView,
    AdminSyncCalendarView,
    CronSyncCalendarView,
    EconomicCalendarView,
    MarketChartView,
    PredictionFeedbackView,
    PredictionHistoryListView,
    PredictSignalView,
    SymbolSearchView,
)

urlpatterns = [
    path("chart/", MarketChartView.as_view(), name="predictor-chart"),
    path("symbols/", SymbolSearchView.as_view(), name="predictor-symbols"),
    path("predict/", PredictSignalView.as_view(), name="predictor-predict"),
    path("history/", PredictionHistoryListView.as_view(), name="predictor-history"),
    path("history/<int:pk>/feedback/", PredictionFeedbackView.as_view(), name="predictor-feedback"),
    path("calendar/", EconomicCalendarView.as_view(), name="predictor-calendar"),
    path("admin/predictions/", AdminPredictionListView.as_view(), name="admin-predictions-list"),
    path("admin/predictions/<int:pk>/", AdminPredictionDetailView.as_view(), name="admin-predictions-detail"),
    path("admin/calendar/sync/", AdminSyncCalendarView.as_view(), name="admin-calendar-sync"),
    path("internal/cron/sync-calendar/", CronSyncCalendarView.as_view(), name="cron-sync-calendar"),
]
