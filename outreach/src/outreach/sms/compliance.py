from __future__ import annotations

import re
from datetime import datetime
from zoneinfo import ZoneInfo

from outreach.settings import settings

STOP_KEYWORDS = {
    "STOP",
    "STOPALL",
    "UNSUBSCRIBE",
    "CANCEL",
    "END",
    "QUIT",
}

_FOOTER_TEMPLATE = " — {sender}. Reply STOP to opt out."


def casl_footer() -> str:
    return _FOOTER_TEMPLATE.format(sender=settings.sender_name)


def apply_footer(body: str) -> str:
    body = body.rstrip()
    footer = casl_footer()
    if footer.strip() in body:
        return body
    return body + footer


def is_stop_message(text: str) -> bool:
    if not text:
        return False
    cleaned = re.sub(r"[^A-Za-z]", "", text).upper()
    return cleaned in STOP_KEYWORDS


def in_quiet_hours(now: datetime | None = None, tz: ZoneInfo | None = None) -> bool:
    """Returns True if `now` is OUTSIDE the allowed send window (i.e. don't send)."""
    tz = tz or settings.tz
    now = (now or datetime.now(tz)).astimezone(tz)
    hour = now.hour
    return not (settings.quiet_hours_start <= hour < settings.quiet_hours_end)
