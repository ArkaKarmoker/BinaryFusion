"""Tests for 8-indicator trading engine, signal token deduction, feedback, and symbol search."""

from unittest.mock import patch

import pytest

from predictor.models import Prediction
from predictor.trading_engine import analyze_dataframe


def test_trading_engine_produces_8_indicators_and_chart(bullish_ohlcv_df):
    result = analyze_dataframe(bullish_ohlcv_df, "BTC-USD", "5m", "binance")
    assert len(result["indicators"]) == 8
    assert result["direction"] == "UP"
    assert result["confidence"] >= 60
    assert result["stop_loss"] is not None
    assert result["take_profit"] is not None
    assert result["take_profit"] > result["entry_price"] > result["stop_loss"]
    assert len(result["chart"]["candles"]) == min(len(bullish_ohlcv_df), 500)
    assert len(result["chart"]["ema_fast"]) > 0
    assert "<span" not in str(result["indicators"])


@pytest.mark.django_db
def test_predict_endpoint_deducts_token_and_allows_feedback(auth_client, trader_user, bullish_ohlcv_df):
    initial_tokens = trader_user.profile.tokens

    with patch("predictor.trading_engine.fetch_market_ohlcv", return_value=(bullish_ohlcv_df, "binance")):
        resp = auth_client.post(
            "/api/v1/predictor/predict/",
            {"symbol": "BTC-USD", "timeframe": "5m"},
            format="json",
        )

    assert resp.status_code == 201
    data = resp.json()
    assert data["signal_saved"] is True
    assert data["token_deducted"] is True
    assert data["remaining_tokens"] == initial_tokens - 1

    trader_user.profile.refresh_from_db()
    assert trader_user.profile.tokens == initial_tokens - 1

    pred_id = data["prediction"]["id"]
    fb_resp = auth_client.post(
        f"/api/v1/predictor/history/{pred_id}/feedback/",
        {"vote": "LIKE"},
        format="json",
    )
    assert fb_resp.status_code == 200
    assert Prediction.objects.get(pk=pred_id).feedback == "LIKE"


@pytest.mark.django_db
def test_predict_endpoint_blocks_zero_token_user(auth_client, trader_user):
    trader_user.profile.tokens = 0
    trader_user.profile.auto_refill_tokens = False
    trader_user.profile.save()

    resp = auth_client.post(
        "/api/v1/predictor/predict/",
        {"symbol": "BTC-USD", "timeframe": "5m"},
        format="json",
    )
    assert resp.status_code == 402


@pytest.mark.django_db
def test_symbol_search_returns_curated_matches(api_client):
    resp = api_client.get("/api/v1/predictor/symbols/?query=BTC")
    assert resp.status_code == 200
    symbols = [item["symbol"] for item in resp.json()["results"]]
    assert "BTC-USD" in symbols
