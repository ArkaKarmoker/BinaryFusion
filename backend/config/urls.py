"""Root URL configuration for BinaryFusion v2 REST API + Legacy Redirects."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

from config.views import HealthCheckView, legacy_frontend_redirect

urlpatterns = [
    # Admin Console (Django Unfold)
    path("admin/", admin.site.urls),
    # Health Probe (used by Render healthCheckPath & UptimeRobot keep-alive)
    path("api/health/", HealthCheckView.as_view(), name="health-check"),
    # OpenAPI 3.1 Schema & Interactive Swagger/ReDoc UI
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # Versioned REST API (v1)
    path("api/v1/auth/", include("accounts.urls_auth")),
    path("api/v1/accounts/", include("accounts.urls")),
    path("api/v1/billing/", include("billing.urls")),
    path("api/v1/predictor/", include("predictor.urls")),
    path("api/v1/support/", include("support.urls")),
    # Legacy v1 NOWPayments IPN URL alias (in case existing webhook points here)
    path(
        "accounts/deposit/nowpayments/ipn/",
        include("billing.urls_legacy_ipn"),
    ),
    # Legacy v1 Monolith Browser Redirects -> Vercel Next.js Frontend
    # Keeps old resume links (https://binaryfusion.onrender.com) working seamlessly!
    path("", legacy_frontend_redirect, {"target_path": ""}, name="root-redirect"),
    path("home/", legacy_frontend_redirect, {"target_path": ""}, name="legacy-home-redirect"),
    path("app/", legacy_frontend_redirect, {"target_path": "/terminal"}, name="legacy-app-redirect"),
    path("login/", legacy_frontend_redirect, {"target_path": "/login"}, name="legacy-login-redirect"),
    path("register/", legacy_frontend_redirect, {"target_path": "/register"}, name="legacy-register-redirect"),
    path(
        "accounts/login/",
        legacy_frontend_redirect,
        {"target_path": "/login"},
        name="legacy-accounts-login-redirect",
    ),
    path(
        "accounts/register/",
        legacy_frontend_redirect,
        {"target_path": "/register"},
        name="legacy-accounts-register-redirect",
    ),
    path(
        "accounts/dashboard/",
        legacy_frontend_redirect,
        {"target_path": "/dashboard"},
        name="legacy-dashboard-redirect",
    ),
    path("terms/", legacy_frontend_redirect, {"target_path": "/terms"}, name="legacy-terms-redirect"),
    path("privacy/", legacy_frontend_redirect, {"target_path": "/privacy"}, name="legacy-privacy-redirect"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif not getattr(settings, "USE_S3_STORAGE", False):
    urlpatterns += [
        re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
    ]
