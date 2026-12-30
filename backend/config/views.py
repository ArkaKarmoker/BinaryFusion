"""System health probe & legacy monolith redirect views."""

import logging
import time

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from django.http import HttpRequest, HttpResponseRedirect
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


def legacy_frontend_redirect(request: HttpRequest, target_path: str = "") -> HttpResponseRedirect:
    """Redirect legacy v1 browser URLs on Render to the decoupled Next.js frontend."""
    base = settings.FRONTEND_URL.rstrip("/")
    query = request.META.get("QUERY_STRING", "")
    destination = f"{base}{target_path}" if target_path else f"{base}/"
    if query:
        destination = f"{destination}?{query}"
    return HttpResponseRedirect(destination)


class HealthCheckView(APIView):
    """Liveness & latency probe for PostgreSQL/DB and Redis cache (used by UptimeRobot & Render)."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["System"],
        summary="System Health Probe",
        description="Checks database and cache connectivity and reports round-trip latency.",
        responses={200: {"type": "object"}},
    )
    def get(self, request):
        checks: dict[str, dict] = {}
        overall_ok = True

        # Database probe
        db_start = time.perf_counter()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            checks["database"] = {
                "status": "ok",
                "engine": connection.vendor,
                "latency_ms": round((time.perf_counter() - db_start) * 1000, 2),
            }
        except Exception as exc:
            overall_ok = False
            logger.warning("Health probe DB check failed: %s", exc)
            checks["database"] = {
                "status": "error",
                "detail": str(exc) if settings.DEBUG else "unavailable",
            }

        # Cache probe (Redis or LocMem fallback)
        cache_start = time.perf_counter()
        try:
            probe_key = "health_probe_ping"
            cache.set(probe_key, "pong", timeout=10)
            val = cache.get(probe_key)
            backend_name = "redis" if settings.REDIS_URL else "locmem"
            checks["cache"] = {
                "status": "ok" if val == "pong" else "degraded",
                "backend": backend_name,
                "latency_ms": round((time.perf_counter() - cache_start) * 1000, 2),
            }
        except Exception as exc:
            logger.warning("Health probe cache check failed: %s", exc)
            checks["cache"] = {
                "status": "degraded",
                "detail": str(exc) if settings.DEBUG else "unavailable",
            }

        return Response(
            {
                "status": "healthy" if overall_ok else "unhealthy",
                "service": "binaryfusion-api",
                "version": "2.0.0",
                "checks": checks,
            },
            status=status.HTTP_200_OK if overall_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
        )
