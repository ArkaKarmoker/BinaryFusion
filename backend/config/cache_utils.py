"""Safe cache helper functions with graceful fallback when Redis is unavailable."""

import logging
from typing import Any

from django.core.cache import cache

logger = logging.getLogger(__name__)


def safe_cache_get(key: str, default: Any = None) -> Any:
    try:
        value = cache.get(key)
        return default if value is None else value
    except Exception as exc:
        logger.warning("Cache GET failed for key '%s': %s", key, exc)
        return default


def safe_cache_set(key: str, value: Any, timeout: int = 60) -> bool:
    try:
        cache.set(key, value, timeout=timeout)
        return True
    except Exception as exc:
        logger.warning("Cache SET failed for key '%s': %s", key, exc)
        return False


def safe_cache_delete(key: str) -> None:
    try:
        cache.delete(key)
    except Exception as exc:
        logger.warning("Cache DELETE failed for key '%s': %s", key, exc)
