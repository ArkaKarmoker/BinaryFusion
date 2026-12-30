"""Tests for Demo Sandbox rich seeding, anti-destruction guards, and 1-hour auto-reset."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.demo_sandbox import reset_demo_sandbox
from accounts.models import DemoSandboxState
from billing.models import PaymentHistory
from predictor.models import Prediction
from support.models import SupportTicket

User = get_user_model()


@pytest.mark.django_db
def test_demo_sandbox_rich_seed_and_anti_destruction_guards():
    summary = reset_demo_sandbox(seed_calendar_fallback=True)
    assert summary["seeded_users"] == 6
    assert summary["seeded_predictions"] == 18
    assert summary["seeded_payments"] == 10
    assert summary["seeded_tickets"] == 5

    trader = User.objects.get(username="trader")
    admin = User.objects.get(username="admin")
    assert admin.is_staff is True
    assert admin.is_superuser is False

    trader_client = APIClient()
    trader_client.force_authenticate(user=trader)

    # 1. Demo trader cannot change password, username, email, or clear avatar
    pw_resp = trader_client.post(
        "/api/v1/accounts/change-password/",
        {
            "current_password": "Trader@1234",
            "new_password": "HackedPassword123!",
            "confirm_new_password": "HackedPassword123!",
        },
        format="json",
    )
    assert pw_resp.status_code == 403

    email_resp = trader_client.patch(
        "/api/v1/accounts/profile/",
        {"email": "hacker@evil.com"},
        format="json",
    )
    assert email_resp.status_code == 403

    avatar_resp = trader_client.patch(
        "/api/v1/accounts/profile/",
        {"clear_avatar": True},
        format="json",
    )
    assert avatar_resp.status_code == 403

    # Safe profile field (telegram) still works interactively!
    ok_resp = trader_client.patch(
        "/api/v1/accounts/profile/",
        {"telegram": "@johndoe_testing"},
        format="json",
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["is_demo"] is True

    # 2. Demo Admin guards
    admin_client = APIClient()
    admin_client.force_authenticate(user=admin)

    # Cannot delete or suspend core demo trader
    del_trader = admin_client.delete(f"/api/v1/accounts/admin/users/{trader.pk}/")
    assert del_trader.status_code == 403

    suspend_trader = admin_client.patch(
        f"/api/v1/accounts/admin/users/{trader.pk}/",
        {"is_active": False},
        format="json",
    )
    assert suspend_trader.status_code == 403

    # Cannot mutate global billing config
    cfg_resp = admin_client.patch(
        "/api/v1/billing/admin/config/",
        {"subscription": {"price": "9999.00"}},
        format="json",
    )
    assert cfg_resp.status_code == 403

    # Cannot issue excessive manual credit
    big_credit = admin_client.post(
        "/api/v1/billing/admin/payments/credit/",
        {"user_id": trader.pk, "payment_type": "bonus", "amount": "5000.00"},
        format="json",
    )
    assert big_credit.status_code == 400

    # CAN create a brand-new temporary non-staff test user and delete it!
    new_u = admin_client.post(
        "/api/v1/accounts/admin/users/",
        {
            "username": "reviewer_temp",
            "email": "reviewer.temp@example.com",
            "password": "TempPassword123!",
            "first_name": "Temp",
            "last_name": "Tester",
        },
        format="json",
    )
    assert new_u.status_code == 201
    new_uid = new_u.json()["id"]
    del_new = admin_client.delete(f"/api/v1/accounts/admin/users/{new_uid}/")
    assert del_new.status_code == 200


@pytest.mark.django_db
@override_settings(CRON_SECRET_TOKEN="demo-cron-secret-xyz")
def test_demo_sandbox_hourly_auto_reset_preserves_real_users(api_client):
    reset_demo_sandbox(seed_calendar_fallback=True)
    trader = User.objects.get(username="trader")

    # Create a real non-demo registered user who must NOT be wiped on hourly reset
    real_user = User.objects.create_user(
        username="real_signup",
        email="real.signup@example.com",
        password="RealPassword123!",
    )

    # Simulate reviewer mutating demo trader's balance & tokens
    trader.profile.tokens = 3
    trader.profile.balance = Decimal("1.00")
    trader.profile.save()

    # Backdate last_reset_at by 65 minutes so hourly auto-reset triggers on /me/
    from config.cache_utils import safe_cache_delete

    safe_cache_delete("demo_sandbox_next_reset_iso")
    state = DemoSandboxState.objects.get(pk=1)
    state.last_reset_at = timezone.now() - timedelta(minutes=65)
    state.save()

    client = APIClient()
    client.force_authenticate(user=trader)
    me_resp = client.get("/api/v1/accounts/me/")
    assert me_resp.status_code == 200
    assert me_resp.json()["profile"]["tokens"] == 82
    assert me_resp.json()["profile"]["balance"] == "45.00"
    assert Prediction.objects.count() == 18
    assert PaymentHistory.objects.count() == 10
    assert SupportTicket.objects.count() == 5

    # Real user remained completely intact!
    assert User.objects.filter(pk=real_user.pk).exists()

    # Cron endpoint requires valid secret
    unauth = api_client.post("/api/v1/accounts/internal/cron/reset-demo/")
    assert unauth.status_code == 403
    ok = api_client.post(
        "/api/v1/accounts/internal/cron/reset-demo/",
        HTTP_X_CRON_SECRET="demo-cron-secret-xyz",
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "reset"
