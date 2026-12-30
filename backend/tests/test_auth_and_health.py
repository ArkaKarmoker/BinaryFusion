"""Tests for Health probe, legacy Render redirects, registration, login, and profile APIs."""

import pytest
from django.conf import settings


@pytest.mark.django_db
def test_health_probe_returns_ok(api_client):
    resp = api_client.get("/api/health/")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["checks"]["database"]["status"] == "ok"
    assert data["checks"]["cache"]["status"] == "ok"


@pytest.mark.django_db
def test_legacy_root_and_app_redirect_to_frontend(api_client):
    root_resp = api_client.get("/")
    assert root_resp.status_code == 302
    assert root_resp["Location"].startswith(settings.FRONTEND_URL)

    app_resp = api_client.get("/app/")
    assert app_resp.status_code == 302
    assert app_resp["Location"] == f"{settings.FRONTEND_URL}/terminal"


@pytest.mark.django_db
def test_register_login_and_me_flow(api_client):
    reg_resp = api_client.post(
        "/api/v1/auth/register/",
        {
            "first_name": "Arka",
            "last_name": "Karmoker",
            "username": "newtrader",
            "email": "newtrader@example.com",
            "password": "StrongPassword123!",
            "password_confirm": "StrongPassword123!",
        },
        format="json",
    )
    assert reg_resp.status_code == 201
    payload = reg_resp.json()
    assert "access" in payload
    assert "refresh" in payload
    assert payload["user"]["profile"]["tokens"] == 10
    assert len(payload["user"]["profile"]["uid"]) == 8

    # Login by email
    login_resp = api_client.post(
        "/api/v1/auth/login/",
        {"identifier": "newtrader@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_resp.status_code == 200
    access = login_resp.json()["access"]

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    me_resp = api_client.get("/api/v1/accounts/me/")
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == "newtrader"

    # Update preferences
    pref_resp = api_client.patch(
        "/api/v1/accounts/preferences/",
        {"theme_preference": "light", "timezone": "Asia/Dhaka", "auto_renew_subscription": True},
        format="json",
    )
    assert pref_resp.status_code == 200
    assert pref_resp.json()["profile"]["timezone"] == "Asia/Dhaka"
    assert pref_resp.json()["profile"]["auto_renew_subscription"] is True
