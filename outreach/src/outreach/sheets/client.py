from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

import gspread
from google.oauth2.service_account import Credentials

from outreach.settings import settings
from outreach.sheets.schema import (
    PROSPECT_COLUMNS,
    PROSPECTS_TAB,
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


def update_prepared(
    row_number: int,
    *,
    message_preview: str,
    sms_link_formula: str,
) -> None:
    """Write the rendered preview + sms: HYPERLINK formula for a row.

    `row_number` is the 1-based sheet row including the header.
    """
    ws = prospects_ws()
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    ws.batch_update(
        [
            {"range": _a1(row_number, "message_preview"), "values": [[message_preview]]},
            {"range": _a1(row_number, "sms_link"), "values": [[sms_link_formula]]},
            {"range": _a1(row_number, "status"), "values": [[Status.READY.value]]},
            {"range": _a1(row_number, "last_action_at"), "values": [[now]]},
        ],
        value_input_option="USER_ENTERED",
    )


def update_status(
    row_number: int,
    *,
    status: Status,
    notes_append: str = "",
) -> None:
    ws = prospects_ws()
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    updates = [
        {"range": _a1(row_number, "status"), "values": [[status.value]]},
        {"range": _a1(row_number, "last_action_at"), "values": [[now]]},
    ]
    if notes_append:
        existing = ws.cell(row_number, col_index("notes")).value or ""
        merged = (existing + " | " if existing else "") + notes_append
        updates.append({"range": _a1(row_number, "notes"), "values": [[merged]]})
    ws.batch_update(updates, value_input_option="USER_ENTERED")


def find_row_by_place_id(place_id: str) -> int | None:
    ws = prospects_ws()
    col = col_index("place_id")
    values = ws.col_values(col)
    for idx, v in enumerate(values, start=1):
        if idx == 1:
            continue
        if v == place_id:
            return idx
    return None


def _a1(row: int, column: str) -> str:
    return gspread.utils.rowcol_to_a1(row, col_index(column))
