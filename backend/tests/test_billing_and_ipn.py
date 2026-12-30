"""Tests for atomic subscriptions, manual deposit approvals, and idempotent NOWPayments IPN webhooks."""

import hashlib
import hmac
import json
from decimal import Decimal

import pytest
from django.test import override_settings

from billing.models import PaymentHistory, SubscriptionSettings


@pytest.mark.django_db
def test_subscribe_premium_idempotent_and_atomic(auth_client, trader_user):
    SubscriptionSettings.get_solo()  # effective price 5.00
    headers = {"HTTP_IDEMPOTENCY_KEY": "sub-key-001"}

    r1 = auth_client.post("/api/v1/billing/subscribe/", {}, format="json", **headers)
    assert r1.status_code == 200
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.subscription == "premium"
    assert trader_user.profile.tokens == 100
    assert trader_user.profile.balance == Decimal("20.00")

    # Replaying with same Idempotency-Key must NOT double charge
    r2 = auth_client.post("/api/v1/billing/subscribe/", {}, format="json", **headers)
    assert r2.status_code == 200
    assert r2["X-Idempotent-Replayed"] == "true"
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance == Decimal("20.00")


@pytest.mark.django_db
def test_manual_deposit_submission_and_admin_approval(auth_client, admin_client, trader_user):
    sub_resp = auth_client.post(
        "/api/v1/billing/deposits/manual/",
        {"transaction_id": "BNP-999111", "amount": "15.00", "payment_note": "Sent via Binance Pay"},
        format="json",
    )
    assert sub_resp.status_code == 201
    pay_id = sub_resp.json()["payment"]["payment_id"]

    # Admin approves once
    approve_resp = admin_client.post(
        f"/api/v1/billing/admin/payments/{pay_id}/review/",
        {"decision": "approve", "amount": "15.00", "remark": "Verified in Binance"},
        format="json",
    )
    assert approve_resp.status_code == 200
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance == Decimal("40.00")

    # Second approval must be blocked (idempotency guard)
    dup_resp = admin_client.post(
        f"/api/v1/billing/admin/payments/{pay_id}/review/",
        {"decision": "approve", "amount": "15.00"},
        format="json",
    )
    assert dup_resp.status_code == 400
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance == Decimal("40.00")


@pytest.mark.django_db
@override_settings(NOWPAYMENTS_IPN_SECRET="test_ipn_secret_123")
def test_nowpayments_ipn_hmac_verification_and_idempotency(api_client, trader_user):
    payment = PaymentHistory.objects.create(
        user=trader_user,
        payment_type=PaymentHistory.TYPE_DEPOSIT,
        currency="USDT",
        amount=Decimal("30.00"),
        payment_method="NOWPayments",
        transaction_id="NP-INIT-1",
        status=PaymentHistory.STATUS_PENDING,
    )

    payload = {
        "order_id": str(payment.payment_id),
        "payment_id": "88442211",
        "payment_status": "finished",
        "actually_paid": 30.0,
        "pay_currency": "usdtbsc",
    }
    canonical = json.dumps(dict(sorted(payload.items())), separators=(",", ":"))
    valid_sig = hmac.new(b"test_ipn_secret_123", canonical.encode("utf-8"), hashlib.sha512).hexdigest()

    # Invalid signature rejected
    bad_resp = api_client.post(
        "/api/v1/billing/deposits/nowpayments/ipn/",
        data=json.dumps(payload),
        content_type="application/json",
        HTTP_X_NOWPAYMENTS_SIG="deadbeef",
    )
    assert bad_resp.status_code == 400

    # Valid signature credits wallet once
    ok_resp = api_client.post(
        "/api/v1/billing/deposits/nowpayments/ipn/",
        data=json.dumps(payload),
        content_type="application/json",
        HTTP_X_NOWPAYMENTS_SIG=valid_sig,
    )
    assert ok_resp.status_code == 200
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance == Decimal("55.00")

    # Duplicate IPN webhook replay does NOT double-credit
    replay_resp = api_client.post(
        "/api/v1/billing/deposits/nowpayments/ipn/",
        data=json.dumps(payload),
        content_type="application/json",
        HTTP_X_NOWPAYMENTS_SIG=valid_sig,
    )
    assert replay_resp.status_code == 200
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance == Decimal("55.00")


@pytest.mark.django_db
def test_newsletter_subscription_and_weekly_stats(api_client, auth_client):
    r1 = api_client.post("/api/v1/accounts/newsletter/", {"email": "alpha@example.com"}, format="json")
    assert r1.status_code == 201
    r2 = api_client.post("/api/v1/accounts/newsletter/", {"email": "alpha@example.com"}, format="json")
    assert r2.status_code == 200

    stats = auth_client.get("/api/v1/accounts/dashboard-stats/")
    assert stats.status_code == 200
    assert len(stats.json()["weekly_signals"]) == 7

