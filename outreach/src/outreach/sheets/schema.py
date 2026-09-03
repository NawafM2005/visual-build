from enum import StrEnum

PROSPECTS_TAB = "Prospects"

PROSPECT_COLUMNS: list[str] = [
    "place_id",
    "business_name",
    "trade",
    "city",
    "phone_e164",
    "website",
    "rating",
    "review_count",
    "qualified",
    "qual_reason",
    "discovered_at",
    "status",
    "last_action_at",
    "message_preview",
    "sms_link",
    "notes",
]


class Status(StrEnum):
    NEW = "new"
    READY = "ready"
    SENT = "sent"
    REPLIED = "replied"
    OPTED_OUT = "opted_out"
    SKIPPED = "skipped"


def col_index(column: str) -> int:
    """1-based column index for the Prospects tab (for gspread cell updates)."""
    return PROSPECT_COLUMNS.index(column) + 1
