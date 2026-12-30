"""End-to-end tests for A-to-Z Admin Operations endpoints and RBAC isolation."""

from decimal import Decimal

import pytest

from accounts.models import NewsletterSubscriber
from billing.models import PaymentHistory
from predictor.models import Prediction
from support.models import SupportTicket


@pytest.mark.django_db
def test_admin_overview_and_rbac_guard(admin_client, auth_client):
    # Trader must be blocked from Admin endpoints
    assert auth_client.get("/api/v1/accounts/admin/overview/").status_code == 403
    assert auth_client.get("/api/v1/predictor/admin/predictions/").status_code == 403
    assert auth_client.get("/api/v1/accounts/admin/newsletter/").status_code == 403

    resp = admin_client.get("/api/v1/accounts/admin/overview/")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["weekly_signals"]) == 7
    assert "newsletter_count" in body
    assert "suspended_users" in body


@pytest.mark.django_db
def test_admin_user_create_update_ledger_and_delete(admin_client, admin_user):
    # Create a new trader via Admin API
    create_resp = admin_client.post(
        "/api/v1/accounts/admin/users/",
        {
            "username": "ops_created_trader",
            "email": "ops_trader@binaryfusion.trade",
            "password": "StrongPassword@123",
            "first_name": "Ops",
            "last_name": "Tester",
            "subscription": "premium",
            "tokens": 100,
            "balance": "25.00",
        },
        format="json",
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    uid = created["id"]
    assert created["profile"]["subscription"] == "premium"
    assert Decimal(created["profile"]["balance"]) == Decimal("25.00")

    # Adjust balance & role via PATCH -> auto-creates ledger entry
    patch_resp = admin_client.patch(
        f"/api/v1/accounts/admin/users/{uid}/",
        {
            "balance": "40.00",
            "balance_note": "VIP Welcome Bonus",
            "is_staff": True,
        },
        format="json",
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["role"] == "ADMIN"
    assert PaymentHistory.objects.filter(
        user_id=uid, payment_type=PaymentHistory.TYPE_BONUS, amount=Decimal("15.00")
    ).exists()

    # Self-delete must be blocked
    self_del = admin_client.delete(f"/api/v1/accounts/admin/users/{admin_user.id}/")
    assert self_del.status_code == 400

    # Deleting the created user succeeds
    del_resp = admin_client.delete(f"/api/v1/accounts/admin/users/{uid}/")
    assert del_resp.status_code == 200


@pytest.mark.django_db
def test_admin_manual_credit_subscription_sweep_analyses_newsletter_and_tickets(
    admin_client, trader_user
):
    # 1. Manual Bonus Credit
    credit_resp = admin_client.post(
        "/api/v1/billing/admin/payments/credit/",
        {
            "user_id": trader_user.id,
            "payment_type": "bonus",
            "amount": "12.50",
            "payment_note": "Promo reward",
        },
        format="json",
    )
    assert credit_resp.status_code == 201
    trader_user.profile.refresh_from_db()
    assert trader_user.profile.balance >= Decimal("12.50")

    # 2. On-demand subscription expiry check
    sweep_resp = admin_client.post("/api/v1/billing/admin/check-subscriptions/", {}, format="json")
    assert sweep_resp.status_code == 200
    assert "processed" in sweep_resp.json()

    # 3. Analyses audit list & delete
    pred = Prediction.objects.create(
        user=trader_user,
        asset="EURUSD=X",
        asset_class="FOREX",
        timeframe="5m",
        direction="UP",
        confidence=78,
    )
    list_preds = admin_client.get("/api/v1/predictor/admin/predictions/?search=EURUSD")
    assert list_preds.status_code == 200
    assert list_preds.json()["count"] >= 1
    assert admin_client.delete(f"/api/v1/predictor/admin/predictions/{pred.id}/").status_code == 204

    # 4. Newsletter add, list & delete
    add_sub = admin_client.post(
        "/api/v1/accounts/admin/newsletter/", {"email": "vip@binaryfusion.trade"}, format="json"
    )
    assert add_sub.status_code == 201
    sub_id = add_sub.json()["id"]
    assert NewsletterSubscriber.objects.filter(pk=sub_id).exists()
    assert admin_client.delete(f"/api/v1/accounts/admin/newsletter/{sub_id}/").status_code == 204

    # 5. Support ticket delete
    ticket = SupportTicket.objects.create(
        user=trader_user,
        subject="Spam test ticket",
        issue_type=SupportTicket.ISSUE_GENERAL,
        description="<p>Delete me</p>",
    )
    assert admin_client.delete(f"/api/v1/support/admin/tickets/{ticket.id}/").status_code == 204
