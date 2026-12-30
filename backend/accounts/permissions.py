"""Reusable DRF permission classes."""

import hmac

from django.conf import settings
from rest_framework import permissions


class IsAdminUserRole(permissions.BasePermission):
    """Allows access only to staff/superuser admin accounts."""

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )


class HasValidCronSecret(permissions.BasePermission):
    """Protects internal scheduled job endpoints triggered by GitHub Actions Cron."""

    def has_permission(self, request, view) -> bool:
        expected = getattr(settings, "CRON_SECRET_TOKEN", "")
        provided = request.headers.get("X-Cron-Secret", "")
        if not expected or not provided:
            return False
        return hmac.compare_digest(expected.encode("utf-8"), provided.encode("utf-8"))
