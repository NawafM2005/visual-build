from enum import StrEnum

PROSPECTS_TAB = "Prospects"
SENT_LOG_TAB = "Sent log"
META_TAB = "Meta"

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
    "message_sid",
    "notes",
]

SENT_LOG_COLUMNS: list[str] = [
    "timestamp",
    "place_id",
    "business_name",
    "phone_e164",
    "template_version",
    "body",
    "result",
    "message_sid",
    "error_code",
    "idempotency_key",
]

META_KEY_LAST_REPLY_SYNC = "last_reply_sync_at"


class Status(StrEnum):
    NEW = "new"
    QUEUED = "queued"
    SENT = "sent"
    FAILED = "failed"
    REPLIED = "replied"
    OPTED_OUT = "opted_out"


def col_index(column: str) -> int:
    """1-based column index for the Prospects tab (for gspread cell updates)."""
    return PROSPECT_COLUMNS.index(column) + 1
