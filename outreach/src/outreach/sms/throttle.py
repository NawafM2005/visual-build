from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Callable


@dataclass
class Throttle:
    """Rate limiter with a per-second cap and a daily cap.

    The per-second cap is enforced by sleeping between calls. The daily cap is
    tracked in-memory for the current process run — the source of truth for
    historical sends is the Sent log in the Google Sheet, which the CLI checks
    on startup to seed `sent_today`.
    """

    per_second_cap: float
    daily_cap: int
    sent_today: int = 0
    _last_send_at: float = 0.0
    _sleep: Callable[[float], None] = time.sleep
    _now: Callable[[], float] = time.monotonic

    def can_send(self) -> bool:
        return self.sent_today < self.daily_cap

    def wait_for_slot(self) -> None:
        if self.per_second_cap <= 0:
            return
        min_gap = 1.0 / self.per_second_cap
        elapsed = self._now() - self._last_send_at
        if elapsed < min_gap:
            self._sleep(min_gap - elapsed)

    def record_send(self) -> None:
        self._last_send_at = self._now()
        self.sent_today += 1
