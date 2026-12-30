"""Predictor API serializers."""

from rest_framework import serializers

from predictor.market_data import VALID_TIMEFRAMES
from predictor.models import Prediction


class PredictRequestSerializer(serializers.Serializer):
    symbol = serializers.CharField(max_length=32)
    timeframe = serializers.ChoiceField(choices=sorted(VALID_TIMEFRAMES), default="5m")


class PredictionSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = Prediction
        fields = [
            "id",
            "signal_id",
            "user",
            "username",
            "asset",
            "asset_class",
            "timeframe",
            "direction",
            "confidence",
            "entry_price",
            "stop_loss",
            "take_profit",
            "risk_reward",
            "consensus",
            "indicators",
            "ai_reasoning",
            "data_source",
            "feedback",
            "status",
            "impact_time",
            "created_at",
        ]
        read_only_fields = fields

    def get_status(self, obj: Prediction) -> str:
        from datetime import timedelta

        from django.utils import timezone

        minutes_map = {"5m": 5, "15m": 15, "1h": 60}
        delta = timedelta(minutes=minutes_map.get(obj.timeframe, 5))
        return "Active" if timezone.now() < (obj.created_at + delta) else "Expired"


class PredictionFeedbackSerializer(serializers.Serializer):
    vote = serializers.ChoiceField(choices=["LIKE", "DISLIKE", "CLEAR"])
