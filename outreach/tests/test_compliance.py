from datetime import datetime
from zoneinfo import ZoneInfo

from outreach.sms.compliance import apply_footer, in_quiet_hours, is_stop_message


def test_apply_footer_appends_once():
    body = "Hello there"
    with_footer = apply_footer(body)
    assert "Reply STOP to opt out" in with_footer
    # idempotent
    assert apply_footer(with_footer) == with_footer


def test_stop_message_detection():
    assert is_stop_message("STOP")
    assert is_stop_message("stop")
    assert is_stop_message(" Stop. ")
    assert is_stop_message("UNSUBSCRIBE")
    assert is_stop_message("CANCEL")
    assert not is_stop_message("Stop calling me")
    assert not is_stop_message("yes please")
    assert not is_stop_message("")


def test_quiet_hours_blocks_night():
    tz = ZoneInfo("America/Toronto")
    night = datetime(2026, 5, 19, 2, 0, tzinfo=tz)
    assert in_quiet_hours(night, tz)


def test_quiet_hours_allows_day():
    tz = ZoneInfo("America/Toronto")
    afternoon = datetime(2026, 5, 19, 14, 0, tzinfo=tz)
    assert not in_quiet_hours(afternoon, tz)


def test_quiet_hours_boundary():
    tz = ZoneInfo("America/Toronto")
    # End hour is exclusive: 18:00 is off-limits
    end = datetime(2026, 5, 19, 18, 0, tzinfo=tz)
    assert in_quiet_hours(end, tz)
    # Start hour is inclusive: 9:00 is allowed
    start = datetime(2026, 5, 19, 9, 0, tzinfo=tz)
    assert not in_quiet_hours(start, tz)
