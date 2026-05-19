from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from typing import Any

from twilio.base.exceptions import TwilioRestException
from twilio.rest import Client

from outreach.settings import settings


@dataclass
class SendResult:
    ok: bool
    message_sid: str = ""
    error_code: str = ""
    error_message: str = ""


@lru_cache(maxsize=1)
def _client() -> Client:
    return Client(settings.twilio_account_sid, settings.twilio_auth_token)


def send_sms(to_e164: str, body: str) -> SendResult:
    try:
        msg = _client().messages.create(
            to=to_e164,
            from_=settings.twilio_from_number,
            body=body,
        )
    except TwilioRestException as e:
        return SendResult(ok=False, error_code=str(e.code), error_message=e.msg)
    return SendResult(ok=True, message_sid=msg.sid)


def fetch_inbound_since(since_iso: str) -> list[Any]:
    """Return Twilio Message objects sent TO our number since `since_iso`."""
    return _client().messages.list(
        to=settings.twilio_from_number,
        date_sent_after=since_iso,
    )
