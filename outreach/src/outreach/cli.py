from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import typer
import yaml

from outreach.scrape.places import place_details, text_search
from outreach.scrape.qualify import normalize_phone, qualify
from outreach.settings import ROOT, settings
from outreach.sheets.client import (
    append_prospects,
    append_sent_log,
    existing_place_ids,
    fetch_all_prospects,
    find_row_by_phone,
    get_last_reply_sync,
    set_last_reply_sync,
    update_prospect_status,
)
from outreach.sheets.schema import Status
from outreach.sms.compliance import apply_footer, in_quiet_hours, is_stop_message
from outreach.sms.throttle import Throttle
from outreach.sms.twilio_client import fetch_inbound_since, send_sms
from outreach.templates import render

app = typer.Typer(add_completion=False, help="VisualBuild outreach pipeline.")

TARGETS_FILE = ROOT / "config" / "targets.yaml"


def _load_targets() -> dict[str, Any]:
    return yaml.safe_load(Path(TARGETS_FILE).read_text())


def _idempotency_key(place_id: str, template_version: str) -> str:
    return hashlib.sha256(f"{place_id}:{template_version}".encode()).hexdigest()[:16]


@app.command()
def scrape(
    city: str = typer.Option("", help="Single city to scrape, e.g. 'Brampton, ON'."),
    trade: str = typer.Option("", help="Single trade key from targets.yaml."),
    limit: int = typer.Option(60, help="Max Place Details lookups per (city, trade)."),
    all: bool = typer.Option(False, "--all", help="Iterate every (city, trade) in targets.yaml."),
) -> None:
    """Discover contractors via Google Places and write new rows to the sheet."""
    targets = _load_targets()
    trades_by_key = {t["key"]: t for t in targets["trades"]}
    chain_blacklist = targets.get("chain_blacklist", [])
    min_review_count = int(targets.get("min_review_count", 5))

    pairs: list[tuple[str, dict[str, Any]]] = []
    if all:
        for c in targets["cities"]:
            for t in targets["trades"]:
                pairs.append((c, t))
    else:
        if not city or not trade:
            raise typer.BadParameter("Provide --city and --trade, or use --all.")
        if trade not in trades_by_key:
            raise typer.BadParameter(f"Unknown trade '{trade}'. Known: {list(trades_by_key)}")
        pairs.append((city, trades_by_key[trade]))

    seen = existing_place_ids()
    typer.echo(f"Already in sheet: {len(seen)} prospects")

    new_rows: list[dict[str, Any]] = []
    for city_name, trade_cfg in pairs:
        query = f"{trade_cfg['query_term']} in {city_name}"
        typer.echo(f"  scraping: {query}")
        count = 0
        for stub in text_search(query):
            if count >= limit:
                break
            pid = stub.get("place_id")
            if not pid or pid in seen:
                continue
            seen.add(pid)
            count += 1
            details = place_details(pid)
            q = qualify(
                details,
                allowed_types=trade_cfg.get("place_types", []),
                chain_blacklist=chain_blacklist,
                min_review_count=min_review_count,
            )
            new_rows.append(
                {
                    "place_id": pid,
                    "business_name": details.get("name", ""),
                    "trade": trade_cfg["key"],
                    "city": city_name,
                    "phone_e164": q.phone_e164,
                    "website": details.get("website", ""),
                    "rating": details.get("rating", ""),
                    "review_count": details.get("user_ratings_total", ""),
                    "qualified": "TRUE" if q.qualified else "FALSE",
                    "qual_reason": q.reason,
                    "discovered_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "status": Status.NEW.value,
                    "last_action_at": "",
                    "message_sid": "",
                    "notes": "",
                }
            )

    appended = append_prospects(new_rows)
    qualified_count = sum(1 for r in new_rows if r["qualified"] == "TRUE")
    typer.echo(f"Appended {appended} new prospects ({qualified_count} qualified).")


@app.command()
def send(
    limit: int = typer.Option(50, help="Max sends this run."),
    trade: str = typer.Option("", help="Filter to a single trade."),
    dry_run: bool = typer.Option(False, "--dry-run", help="Render and print only."),
) -> None:
    """Send SMS to qualified `new` prospects, updating the sheet as we go."""
    rows = fetch_all_prospects()

    if in_quiet_hours() and not dry_run:
        typer.echo(
            f"In quiet hours ({settings.quiet_hours_start}-{settings.quiet_hours_end}"
            f" {settings.default_timezone}). Aborting."
        )
        raise typer.Exit(code=1)

    today_iso = datetime.now(settings.tz).date().isoformat()
    sent_today = sum(
        1
        for r in rows
        if r.get("status") == Status.SENT.value
        and str(r.get("last_action_at", "")).startswith(today_iso)
    )
    throttle = Throttle(
        per_second_cap=settings.per_second_cap,
        daily_cap=settings.daily_send_cap,
        sent_today=sent_today,
    )
    typer.echo(f"Already sent today: {sent_today}/{settings.daily_send_cap}")

    sends_done = 0
    for sheet_row_idx, row in enumerate(rows, start=2):
        if sends_done >= limit:
            break
        if not throttle.can_send():
            typer.echo("Daily cap reached.")
            break
        if str(row.get("qualified", "")).upper() != "TRUE":
            continue
        if row.get("status") != Status.NEW.value:
            continue
        if trade and row.get("trade") != trade:
            continue
        phone = row.get("phone_e164", "")
        if not phone:
            continue

        body = render(
            row.get("trade", ""),
            {
                "business_name": row.get("business_name", "there"),
                "city": row.get("city", ""),
                "trade": row.get("trade", ""),
                "first_name": "",
            },
        )
        full_body = apply_footer(body)

        idem = _idempotency_key(row["place_id"], settings.template_version)

        if dry_run:
            typer.echo(f"[dry-run] -> {phone} ({len(full_body)} chars)\n  {full_body}\n")
            sends_done += 1
            continue

        throttle.wait_for_slot()
        result = send_sms(phone, full_body)
        throttle.record_send()
        sends_done += 1

        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "place_id": row.get("place_id", ""),
            "business_name": row.get("business_name", ""),
            "phone_e164": phone,
            "template_version": settings.template_version,
            "body": full_body,
            "result": "sent" if result.ok else "failed",
            "message_sid": result.message_sid,
            "error_code": result.error_code,
            "idempotency_key": idem,
        }
        append_sent_log(log_entry)

        if result.ok:
            update_prospect_status(
                sheet_row_idx,
                status=Status.SENT,
                message_sid=result.message_sid,
            )
            typer.echo(f"  sent  -> {phone} ({result.message_sid})")
        else:
            update_prospect_status(
                sheet_row_idx,
                status=Status.FAILED,
                notes_append=f"twilio:{result.error_code} {result.error_message}",
            )
            typer.echo(f"  fail  -> {phone} ({result.error_code} {result.error_message})")

    typer.echo(f"Done. Attempted {sends_done} sends.")


@app.command("sync-replies")
def sync_replies() -> None:
    """Poll Twilio for inbound messages and update prospect statuses."""
    last = get_last_reply_sync()
    since = last or datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    since_iso = since.astimezone(timezone.utc).isoformat()
    typer.echo(f"Fetching inbound messages since {since_iso}")

    messages = fetch_inbound_since(since_iso)
    updated = 0
    for msg in messages:
        from_phone = normalize_phone(msg.from_)
        if not from_phone:
            continue
        row_idx = find_row_by_phone(from_phone)
        if not row_idx:
            continue
        if is_stop_message(msg.body or ""):
            update_prospect_status(row_idx, status=Status.OPTED_OUT, notes_append="STOP received")
        else:
            snippet = (msg.body or "").strip().replace("\n", " ")[:140]
            update_prospect_status(row_idx, status=Status.REPLIED, notes_append=f"reply: {snippet}")
        updated += 1

    set_last_reply_sync(datetime.now(timezone.utc))
    typer.echo(f"Updated {updated} rows from {len(messages)} inbound messages.")


if __name__ == "__main__":
    app()
