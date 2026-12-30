"""Shared pytest fixtures for BinaryFusion v2 backend tests."""

from decimal import Decimal

import numpy as np
import pandas as pd
import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture(autouse=True)
def isolated_media_root(settings, tmp_path):
    """Prevent tests from writing temporary avatar uploads into backend/media/."""
    settings.MEDIA_ROOT = tmp_path / "media"


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def trader_user(db):
    user = User.objects.create_user(
        username="testtrader",
        email="trader@example.com",
        password="StrongPassword123!",
        first_name="Test",
        last_name="Trader",
    )
    profile = user.profile
    profile.balance = Decimal("25.00")
    profile.tokens = 10
    profile.max_tokens = 10
    profile.save()
    return user


@pytest.fixture
def admin_user(db):
    user = User.objects.create_user(
        username="testadmin",
        email="admin@example.com",
        password="AdminPassword123!",
        first_name="Super",
        last_name="Admin",
        is_staff=True,
        is_superuser=True,
    )
    return user


@pytest.fixture
def auth_client(api_client, trader_user):
    api_client.force_authenticate(user=trader_user)
    return api_client


@pytest.fixture
def admin_client(admin_user):
    client = APIClient()
    client.force_authenticate(user=admin_user)
    return client


@pytest.fixture
def bullish_ohlcv_df():
    """Synthetic strongly trending upward OHLCV series (150 candles) for deterministic indicator tests."""
    n = 150
    base_ts = 1_750_000_000
    times = [base_ts + i * 300 for i in range(n)]
    trend = np.linspace(100.0, 140.0, n)
    # Sharp acceleration at the tail to trigger bullish momentum/EMA/Ichimoku/BB
    trend[-15:] += np.linspace(0.0, 12.0, 15)
    opens = trend - 0.35
    closes = trend + 0.45
    highs = closes + 0.6
    lows = opens - 0.4
    volumes = np.full(n, 1500.0)
    df = pd.DataFrame(
        {
            "time": times,
            "open": opens,
            "high": highs,
            "low": lows,
            "close": closes,
            "volume": volumes,
        }
    )
    df["dt"] = pd.to_datetime(df["time"], unit="s", utc=True)
    return df.set_index("dt")
