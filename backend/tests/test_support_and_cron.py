"""Tests for support ticket XSS sanitization and secret-protected cron endpoints."""

from datetime import timedelta

import pytest
from django.test import override_settings
from django.utils import timezone

from accounts.models import Profile
from billing.models import SubscriptionSettings


@pytest.mark.django_db
def test_support_ticket_sanitizes_xss_and_admin_can_reply(auth_client, admin_client):
    create_resp = auth_client.post(
        "/api/v1/support/tickets/",
        {
            "subject": "Deposit question",
            "issue_type": "billing",
            "description": '<p>Need help</p><script>alert("xss")</script>',
        },
        format="json",
    )
    assert create_resp.status_code == 201
    ticket = create_resp.json()
    assert "<script>" not in ticket["description"]
    assert "<p>Need help</p>" in ticket["description"]

    reply_resp = admin_client.patch(
        f"/api/v1/support/admin/tickets/{ticket['id']}/",
        {"status": "resolved", "admin_response": "<p>Resolved!</p><img src=x onerror=alert(1)>"},
        format="json",
    )
    assert reply_resp.status_code == 200
    assert "onerror" not in reply_resp.json()["admin_response"]
    assert reply_resp.json()["status"] == "resolved"


@pytest.mark.django_db
@override_settings(CRON_SECRET_TOKEN="super-secret-cron-token")
def test_cron_subscription_expiry_requires_secret_and_downgrades(api_client, trader_user):
    SubscriptionSettings.get_solo()
    profile = trader_user.profile
    profile.subscription = Profile.SUBSCRIPTION_PREMIUM
    profile.subscription_end_date = timezone.now() - timedelta(hours=2)
    profile.auto_renew_subscription = False
    profile.tokens = 50
    profile.save()

    # Unauthorized request blocked
    unauth = api_client.post("/api/v1/billing/internal/cron/check-subscriptions/")
    assert unauth.status_code == 403

    # Authorized cron request downgrades expired user
    ok = api_client.post(
        "/api/v1/billing/internal/cron/check-subscriptions/",
        HTTP_X_CRON_SECRET="super-secret-cron-token",
    )
    assert ok.status_code == 200
    assert ok.json()["downgraded"] == 1

    profile.refresh_from_db()
    assert profile.subscription == Profile.SUBSCRIPTION_FREE
    assert profile.tokens == 10


@pytest.mark.django_db
def test_just_in_time_subscription_expiry_auto_renews_and_downgrades(auth_client, trader_user):
    SubscriptionSettings.get_solo()  # effective price 5.00
    profile = trader_user.profile

    # Case 1: Expired Premium with auto_renew=True & sufficient balance -> auto-renews immediately
    profile.subscription = Profile.SUBSCRIPTION_PREMIUM
    profile.subscription_end_date = timezone.now() - timedelta(minutes=5)
    profile.auto_renew_subscription = True
    profile.tokens = 12
    profile.save()

    me_renew = auth_client.get("/api/v1/accounts/me/")
    assert me_renew.status_code == 200
    assert me_renew.json()["profile"]["subscription"] == Profile.SUBSCRIPTION_PREMIUM
    assert me_renew.json()["profile"]["tokens"] == 100
    profile.refresh_from_db()
    assert profile.subscription == Profile.SUBSCRIPTION_PREMIUM
    assert profile.tokens == 100
    assert profile.subscription_end_date > timezone.now()

    # Case 2: Expired Premium with auto_renew=False -> downgrades immediately on /me/
    profile.subscription_end_date = timezone.now() - timedelta(minutes=10)
    profile.auto_renew_subscription = False
    profile.save()

    me_down = auth_client.get("/api/v1/accounts/me/")
    assert me_down.status_code == 200
    assert me_down.json()["profile"]["subscription"] == Profile.SUBSCRIPTION_FREE
    assert me_down.json()["profile"]["tokens"] == 10
    profile.refresh_from_db()
    assert profile.subscription == Profile.SUBSCRIPTION_FREE
    assert profile.tokens == 10
