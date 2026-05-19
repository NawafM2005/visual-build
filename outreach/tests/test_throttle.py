from outreach.sms.throttle import Throttle


def test_daily_cap_blocks_after_limit():
    t = Throttle(per_second_cap=10, daily_cap=2)
    assert t.can_send()
    t.record_send()
    assert t.can_send()
    t.record_send()
    assert not t.can_send()


def test_per_second_cap_inserts_sleep():
    sleeps: list[float] = []
    fake_now = [0.0]

    def now():
        return fake_now[0]

    def sleep(s):
        sleeps.append(s)
        fake_now[0] += s

    t = Throttle(per_second_cap=1, daily_cap=10, _sleep=sleep, _now=now)
    t.wait_for_slot()
    t.record_send()
    # An immediate second call must sleep ~1s
    t.wait_for_slot()
    assert sleeps and abs(sleeps[-1] - 1.0) < 0.01


def test_zero_per_second_cap_is_noop():
    sleeps: list[float] = []
    t = Throttle(
        per_second_cap=0,
        daily_cap=10,
        _sleep=lambda s: sleeps.append(s),
        _now=lambda: 0.0,
    )
    t.wait_for_slot()
    t.record_send()
    t.wait_for_slot()
    assert sleeps == []
