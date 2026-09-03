from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import typer
import yaml

from outreach.scrape.places import place_details, text_search
from outreach.scrape.qualify import qualify
from outreach.settings import ROOT
from outreach.sheets.client import (
    append_prospects,
    existing_place_ids,
    fetch_all_prospects,
    find_row_by_place_id,
    update_prepared,
    update_status,
)
from outreach.sheets.schema import Status
from outreach.sms.compliance import apply_footer
from outreach.sms.link import hyperlink_formula
from outreach.templates import render

app = typer.Typer(add_completion=False, help="VisualBuild outreach pipeline.")

TARGETS_FILE = ROOT / "config" / "targets.yaml"


def _load_targets() -> dict[str, Any]:
    return yaml.safe_load(Path(TARGETS_FILE).read_text())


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
                    "message_preview": "",
                    "sms_link": "",
                    "notes": "",
                }
            )

    appended = append_prospects(new_rows)
    qualified_count = sum(1 for r in new_rows if r["qualified"] == "TRUE")
    typer.echo(f"Appended {appended} new prospects ({qualified_count} qualified).")


@app.command()
def prepare(
    limit: int = typer.Option(50, help="Max rows to prepare this run."),
    trade: str = typer.Option("", help="Filter to a single trade."),
) -> None:
    """Render the message + sms: deeplink for each qualified `new` row.

    Open the sheet on your phone and tap the link in the `sms_link` column —
    your Messages app opens with the recipient and body pre-filled.
    """
    rows = fetch_all_prospects()
    prepared = 0

    for sheet_row_idx, row in enumerate(rows, start=2):
        if prepared >= limit:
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
        formula = hyperlink_formula(phone, full_body, label="Send")

        update_prepared(
            sheet_row_idx,
            message_preview=full_body,
            sms_link_formula=formula,
        )
        prepared += 1
        typer.echo(f"  ready -> {row.get('business_name')} ({phone})")

    typer.echo(f"Prepared {prepared} rows. Tap the Send link on your phone to send.")


@app.command("mark-sent")
def mark_sent(
    place_ids: list[str] = typer.Argument(..., help="One or more place_ids to mark as sent."),
) -> None:
    """Flip the given rows from `ready` to `sent` after you've tapped Send."""
    updated = 0
    for pid in place_ids:
        row_idx = find_row_by_place_id(pid)
        if not row_idx:
            typer.echo(f"  miss  -> {pid} (not in sheet)")
            continue
        update_status(row_idx, status=Status.SENT)
        updated += 1
        typer.echo(f"  sent  -> {pid}")
    typer.echo(f"Updated {updated} rows.")


@app.command()
def skip(
    place_ids: list[str] = typer.Argument(..., help="One or more place_ids to skip."),
    reason: str = typer.Option("", help="Optional note written to the row."),
) -> None:
    """Mark rows as skipped so they won't be picked up by `prepare` again."""
    updated = 0
    for pid in place_ids:
        row_idx = find_row_by_place_id(pid)
        if not row_idx:
            typer.echo(f"  miss  -> {pid} (not in sheet)")
            continue
        update_status(row_idx, status=Status.SKIPPED, notes_append=reason)
        updated += 1
    typer.echo(f"Updated {updated} rows.")


if __name__ == "__main__":
    app()
