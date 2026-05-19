from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from outreach.settings import ROOT

TEMPLATES_FILE = ROOT / "config" / "message_templates.yaml"


@lru_cache(maxsize=1)
def _load() -> dict[str, Any]:
    return yaml.safe_load(Path(TEMPLATES_FILE).read_text())


def render(trade: str, vars: dict[str, Any]) -> str:
    data = _load()
    by_trade = data.get("by_trade") or {}
    template = by_trade.get(trade) or data["default"]
    return template.format(**vars).strip()
