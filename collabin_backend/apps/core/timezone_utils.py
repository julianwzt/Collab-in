from datetime import datetime
from typing import Optional
from zoneinfo import ZoneInfo
from django.utils import timezone


DEFAULT_TIMEZONE = "Asia/Jakarta"


def get_user_timezone(user) -> str:
    if user is not None and getattr(user, "timezone", None):
        tz = user.timezone.strip()
        if tz:
            return tz
    return DEFAULT_TIMEZONE


def format_datetime(dt: Optional[datetime], tz_name: str = DEFAULT_TIMEZONE) -> Optional[str]:
    if dt is None:
        return None
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_default_timezone())
    try:
        target = ZoneInfo(tz_name)
    except Exception:
        target = ZoneInfo(DEFAULT_TIMEZONE)
    return dt.astimezone(target).isoformat()


def parse_datetime_input(value: Optional[str]) -> Optional[datetime]:
    if value is None:
        return None
    raw = str(value).strip()
    if not raw:
        return None
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, ZoneInfo(DEFAULT_TIMEZONE))
    return dt
