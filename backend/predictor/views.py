"""Signal prediction, live chart preview, symbol search, feedback, and calendar API views."""

import logging

from django.db import transaction
from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.demo_sandbox import ALL_DEMO_USERNAMES, is_demo_account
from accounts.models import Profile
from accounts.permissions import HasValidCronSecret, IsAdminUserRole
from billing.services import BillingError, ensure_user_subscription_fresh, subscribe_or_refill_premium
from config.cache_utils import safe_cache_get, safe_cache_set
from predictor.market_data import (
    VALID_TIMEFRAMES,
    detect_asset_class,
    fetch_market_ohlcv,
    search_symbols,
)
from predictor.models import EconomicCalendar, Prediction
from predictor.scraper import sync_economic_calendar
from predictor.serializers import (
    PredictionFeedbackSerializer,
    PredictionSerializer,
    PredictRequestSerializer,
)
from predictor.trading_engine import build_chart_payload, run_signal_analysis

logger = logging.getLogger(__name__)


class MarketChartView(APIView):
    """Free interactive OHLCV + EMA 10/20 chart endpoint (does not consume a signal token)."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "market_chart"

    @extend_schema(tags=["Predictor"], summary="Fetch interactive OHLCV & EMA chart data")
    def get(self, request):
        symbol = (request.query_params.get("symbol") or "BTC-USD").upper().strip()
        timeframe = request.query_params.get("timeframe", "5m")
        if timeframe not in VALID_TIMEFRAMES:
            timeframe = "5m"
        try:
            df, source = fetch_market_ohlcv(symbol, timeframe)
            chart = build_chart_payload(df)
            return Response(
                {
                    "symbol": symbol,
                    "asset_class": detect_asset_class(symbol),
                    "timeframe": timeframe,
                    "data_source": source,
                    **chart,
                }
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except Exception as exc:
            logger.error("MarketChart error for %s: %s", symbol, exc)
            return Response(
                {"detail": "Unable to retrieve market data right now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class SymbolSearchView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "symbol_search"

    @extend_schema(tags=["Predictor"], summary="Autocomplete trading symbols across Crypto, Forex & Stocks")
    def get(self, request):
        query = request.query_params.get("query", "")
        return Response({"results": search_symbols(query)})


class PredictSignalView(APIView):
    """Run 8-indicator consensus analysis and atomically deduct 1 signal token (with optional auto-refill)."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "signal_predict"

    @extend_schema(tags=["Predictor"], request=PredictRequestSerializer)
    def post(self, request):
        serializer = PredictRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        symbol = serializer.validated_data["symbol"].upper().strip()
        timeframe = serializer.validated_data["timeframe"]

        # Enforce real-time subscription expiry before checking token balance
        ensure_user_subscription_fresh(request.user)
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile.refresh_from_db()
        if profile.tokens <= 0:
            if profile.auto_refill_tokens and profile.subscription == Profile.SUBSCRIPTION_PREMIUM:
                try:
                    profile, _ = subscribe_or_refill_premium(request.user, is_auto=True)
                except BillingError as exc:
                    return Response({"detail": exc.message}, status=status.HTTP_402_PAYMENT_REQUIRED)
            else:
                return Response(
                    {"detail": "Insufficient signal tokens. Upgrade to Premium or refill tokens in Billing."},
                    status=status.HTTP_402_PAYMENT_REQUIRED,
                )

        try:
            analysis = run_signal_analysis(symbol, timeframe)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error("Signal analysis failed for %s (%s): %s", symbol, timeframe, exc)
            return Response(
                {"detail": "Market data provider is temporarily unavailable. Please retry."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if analysis["direction"] == "NEUTRAL":
            # Do not burn a user's token when indicators are deadlocked neutral!
            return Response(
                {
                    "signal_saved": False,
                    "token_deducted": False,
                    "remaining_tokens": profile.tokens,
                    "max_tokens": profile.max_tokens,
                    "detail": (
                        f"Neutral consensus on {symbol} ({timeframe}). No clear directional edge — "
                        "your token was NOT deducted."
                    ),
                    "analysis": {
                        **analysis,
                        "entry_price": str(analysis["entry_price"]),
                        "stop_loss": None,
                        "take_profit": None,
                        "risk_reward": None,
                    },
                },
                status=status.HTTP_200_OK,
            )

        # Atomic row-locked token deduction & signal persistence
        with transaction.atomic():
            locked_profile = Profile.objects.select_for_update().get(user=request.user)
            if locked_profile.tokens <= 0:
                return Response(
                    {"detail": "Insufficient signal tokens."},
                    status=status.HTTP_402_PAYMENT_REQUIRED,
                )
            locked_profile.tokens -= 1
            locked_profile.save(update_fields=["tokens", "updated_at"])

            prediction = Prediction.objects.create(
                user=request.user,
                asset=analysis["symbol"],
                asset_class=analysis["asset_class"],
                timeframe=analysis["timeframe"],
                direction=analysis["direction"],
                confidence=analysis["confidence"],
                entry_price=analysis["entry_price"],
                stop_loss=analysis["stop_loss"],
                take_profit=analysis["take_profit"],
                risk_reward=analysis["risk_reward"],
                consensus=analysis["consensus"],
                indicators=analysis["indicators"],
                ai_reasoning=analysis["ai_reasoning"],
                data_source=analysis["data_source"],
            )

        return Response(
            {
                "signal_saved": True,
                "token_deducted": True,
                "remaining_tokens": locked_profile.tokens,
                "max_tokens": locked_profile.max_tokens,
                "prediction": PredictionSerializer(prediction).data,
                "chart": analysis["chart"],
            },
            status=status.HTTP_201_CREATED,
        )


class PredictionHistoryListView(generics.ListAPIView):
    serializer_class = PredictionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Prediction.objects.none()
        qs = Prediction.objects.filter(user=self.request.user).select_related("user")
        direction = self.request.query_params.get("direction", "").strip().upper()
        timeframe = self.request.query_params.get("timeframe", "").strip()
        feedback = self.request.query_params.get("feedback", "").strip().upper()
        search = self.request.query_params.get("search", "").strip()
        if direction in ("UP", "DOWN", "NEUTRAL"):
            qs = qs.filter(direction=direction)
        if timeframe in VALID_TIMEFRAMES:
            qs = qs.filter(timeframe=timeframe)
        if feedback in ("LIKE", "DISLIKE"):
            qs = qs.filter(feedback=feedback)
        if search:
            qs = qs.filter(Q(asset__icontains=search) | Q(signal_id__icontains=search))
        return qs


class PredictionFeedbackView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=["Predictor"], request=PredictionFeedbackSerializer)
    def post(self, request, pk: int):
        prediction = generics.get_object_or_404(Prediction, pk=pk, user=request.user)
        serializer = PredictionFeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vote = serializer.validated_data["vote"]
        prediction.feedback = None if vote == "CLEAR" else vote
        prediction.save(update_fields=["feedback"])
        return Response(
            {"id": prediction.id, "feedback": prediction.feedback},
            status=status.HTTP_200_OK,
        )


class EconomicCalendarView(APIView):
    """Serve cached Forex Factory economic calendar events."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(tags=["Predictor"], summary="Get upcoming economic calendar events")
    def get(self, request):
        cached = safe_cache_get("economic_calendar_payload")
        if cached is not None:
            return Response(cached)

        entry = EconomicCalendar.objects.first()
        payload = (
            entry.data
            if (entry and entry.data)
            else {"count": 0, "timezone_info": "All times are in UTC", "last_updated": None, "events": []}
        )
        safe_cache_set("economic_calendar_payload", payload, timeout=300)
        return Response(payload)


class AdminPredictionListView(generics.ListAPIView):
    """List and filter all market analyses across the platform for Admin Audit."""

    permission_classes = [IsAdminUserRole]
    serializer_class = PredictionSerializer

    def get_queryset(self):
        qs = Prediction.objects.select_related("user").order_by("-created_at")
        direction = self.request.query_params.get("direction", "").strip().upper()
        timeframe = self.request.query_params.get("timeframe", "").strip()
        feedback = self.request.query_params.get("feedback", "").strip().upper()
        search = self.request.query_params.get("search", "").strip()
        if direction in ("UP", "DOWN", "NEUTRAL"):
            qs = qs.filter(direction=direction)
        if timeframe in VALID_TIMEFRAMES:
            qs = qs.filter(timeframe=timeframe)
        if feedback in ("LIKE", "DISLIKE"):
            qs = qs.filter(feedback=feedback)
        elif feedback == "NONE":
            qs = qs.filter(feedback__isnull=True)
        if search:
            qs = qs.filter(
                Q(asset__icontains=search)
                | Q(signal_id__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
            )
        return qs


class AdminPredictionDetailView(generics.RetrieveDestroyAPIView):
    permission_classes = [IsAdminUserRole]
    queryset = Prediction.objects.select_related("user")
    serializer_class = PredictionSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if (
            is_demo_account(request.user)
            and instance.user.username.lower() in ALL_DEMO_USERNAMES
            and Prediction.objects.filter(user__username__in=ALL_DEMO_USERNAMES).count() <= 14
        ):
            return Response(
                {"detail": "Demo Sandbox: Core demo analysis records are protected from deletion."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)


class AdminSyncCalendarView(APIView):
    permission_classes = [IsAdminUserRole]

    @extend_schema(tags=["Admin"], summary="Manually refresh Forex Factory economic calendar")
    def post(self, request):
        result = sync_economic_calendar()
        return Response(result, status=status.HTTP_200_OK)


class CronSyncCalendarView(APIView):
    """Secret-protected daily cron endpoint invoked by GitHub Actions."""

    permission_classes = [HasValidCronSecret]
    authentication_classes = []

    @extend_schema(tags=["System"], summary="Scheduled Forex Factory economic calendar sync")
    def post(self, request):
        result = sync_economic_calendar()
        return Response(result, status=status.HTTP_200_OK)
