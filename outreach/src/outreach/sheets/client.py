from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

import gspread
from google.oauth2.service_account import Credentials

from outreach.settings import settings
from outreach.sheets.schema import (
    META_KEY_LAST_REPLY_SYNC,
    META_TAB,
    PROSPECT_COLUMNS,
    PROSPECTS_TAB,
    SENT_LOG_COLUMNS,
    SENT_LOG_TAB,
    Status,
    col_index,
)

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.file",
]


@lru_cache(maxsize=1)
def _client() -> gspread.Client:
    creds = Credentials.from_service_account_file(
        str(settings.service_account_path), scopes=SCOPES
    )
    return gspread.authorize(creds)


@lru_cache(maxsize=1)
def _spreadsheet() -> gspread.Spreadsheet:
    return _client().open_by_key(settings.google_sheet_id)


def _ensure_tab(title: str, headers: list[str]) -> gspread.Worksheet:
    sh = _spreadsheet()
    try:
        ws = sh.worksheet(title)
    except gspread.WorksheetNotFound:
        ws = sh.add_worksheet(title=title, rows=1000, cols=max(len(headers), 5))
        ws.append_row(headers, value_input_option="RAW")
        return ws
    existing = ws.row_values(1)
    if existing != headers:
        ws.update("A1", [headers], value_input_option="RAW")
    return ws


def prospects_ws() -> gspread.Worksheet:
    return _ensure_tab(PROSPECTS_TAB, PROSPECT_COLUMNS)


def sent_log_ws() -> gspread.Worksheet:
    return _ensure_tab(SENT_LOG_TAB, SENT_LOG_COLUMNS)


def meta_ws() -> gspread.Worksheet:
    return _ensure_tab(META_TAB, ["key", "value"])


def fetch_all_prospects() -> list[dict[str, Any]]:
    ws = prospects_ws()
    return ws.get_all_records(expected_headers=PROSPECT_COLUMNS)


def existing_place_ids() -> set[str]:
    return {row["place_id"] for row in fetch_all_prospects() if row.get("place_id")}


def append_prospects(rows: list[dict[str, Any]]) -> int:
    if not rows:
        return 0
    ws = prospects_ws()
    values = [[r.get(c, "") for c in PROSPECT_COLUMNS] for r in rows]
    ws.append_rows(values, value_input_option="USER_ENTERED")
    return len(values)


def update_prospect_status(
    row_number: int,
    *,
    status: Status,
    message_sid: str = "",
    notes_append: str = "",
) -> None:
    """Update status / last_action_at / message_sid / notes for a single row.

    `row_number` is the 1-based sheet row including the header
    (so the first data row is row_number=2).
    """
    ws = prospects_ws()
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    updates = [
        {"range": _a1(row_number, "status"), "values": [[status.value]]},
        {"range": _a1(row_number, "last_action_at"), "values": [[now]]},
    ]
    if message_sid:
        updates.append(
            {"range": _a1(row_number, "message_sid"), "values": [[message_sid]]}
        )
    if notes_append:
        existing = ws.cell(row_number, col_index("notes")).value or ""
        merged = (existing + " | " if existing else "") + notes_append
        updates.append({"range": _a1(row_number, "notes"), "values": [[merged]]})
    ws.batch_update(updates, value_input_option="USER_ENTERED")


def append_sent_log(entry: dict[str, Any]) -> None:
    ws = sent_log_ws()
    ws.append_row(
        [entry.get(c, "") for c in SENT_LOG_COLUMNS],
        value_input_option="USER_ENTERED",
    )


def get_last_reply_sync() -> datetime | None:
    ws = meta_ws()
    records = ws.get_all_records()
    for row in records:
        if row.get("key") == META_KEY_LAST_REPLY_SYNC and row.get("value"):
            return datetime.fromisoformat(str(row["value"]))
    return None


def set_last_reply_sync(value: datetime) -> None:
    ws = meta_ws()
    iso = value.astimezone(timezone.utc).isoformat(timespec="seconds")
    records = ws.get_all_records()
    for idx, row in enumerate(records, start=2):
        if row.get("key") == META_KEY_LAST_REPLY_SYNC:
            ws.update_cell(idx, 2, iso)
            return
    ws.append_row([META_KEY_LAST_REPLY_SYNC, iso], value_input_option="RAW")


def find_row_by_phone(phone_e164: str) -> int | None:
    """Return 1-based row index of the first Prospects row matching the phone."""
    ws = prospects_ws()
    col = col_index("phone_e164")
    values = ws.col_values(col)
    for idx, v in enumerate(values, start=1):
        if idx == 1:
            continue  # header
        if v == phone_e164:
            return idx
    return None


def _a1(row: int, column: str) -> str:
    return gspread.utils.rowcol_to_a1(row, col_index(column))
