"""Forex Factory economic calendar scraper using curl_cffi with DB persistence."""

import logging
from datetime import UTC, datetime

from curl_cffi import requests as cffi_requests

from config.cache_utils import safe_cache_delete
from predictor.models import EconomicCalendar

logger = logging.getLogger(__name__)


def fetch_forex_factory_calendar() -> dict | None:
    url = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
    try:
        resp = cffi_requests.get(url, impersonate="chrome110", timeout=25)
        events_data = resp.json()
        if not isinstance(events_data, list):
            return None

        extracted = []
        for ev in events_data:
            date_str = ev.get("date", "")
            ts = 0
            utc_str = ""
            if date_str:
                try:
                    dt_obj = datetime.fromisoformat(date_str).astimezone(UTC)
                    ts = int(dt_obj.timestamp())
                    utc_str = dt_obj.strftime("%Y-%m-%d %H:%M:%S")
                except Exception:
                    pass

            extracted.append(
                {
                    "title": ev.get("title", ""),
                    "country": ev.get("country", ""),
                    "currency": ev.get("country", ""),
                    "impact": ev.get("impact", "Low"),
                    "forecast": ev.get("forecast", ""),
                    "previous": ev.get("previous", ""),
                    "actual": ev.get("actual", ""),
                    "utc_timestamp": ts,
                    "utc_datetime": utc_str,
                }
            )

        return {
            "count": len(extracted),
            "timezone_info": "All times are in UTC",
            "last_updated": datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S"),
            "events": extracted,
        }
    except Exception as exc:
        logger.error("Forex Factory calendar sync failed: %s", exc)
        return None


def sync_economic_calendar() -> dict:
    data = fetch_forex_factory_calendar()
    if data and "events" in data:
        EconomicCalendar.objects.update_or_create(id=1, defaults={"data": data})
        safe_cache_delete("economic_calendar_payload")
        return {"status": "synced", "count": data["count"], "last_updated": data["last_updated"]}
    return {"status": "failed", "count": 0}
