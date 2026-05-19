# Outreach pipeline

Internal sales tool for VisualBuild. Discovers exterior-renovation contractors
via the Google Places API, qualifies them, writes them to a Google Sheet, and
sends CASL-compliant cold SMS via Twilio.

> Not part of the pnpm workspace. Lives in its own Python project so the Node
> monorepo stays clean.

## Stages

1. `outreach scrape` — Google Places → qualify → append new rows to the `Prospects` tab.
2. `outreach send` — read sheet → throttle + quiet hours → Twilio SMS → write status back.
3. `outreach sync-replies` — poll Twilio inbound → mark `replied` / `opted_out` in the sheet.

## Setup

```bash
cd outreach
python3.11 -m venv venv
source venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
```

### Credentials you need

1. **Google Places API key** — Enable "Places API" in a Google Cloud project, create an API key, restrict it to Places API. Put it in `.env` as `GOOGLE_PLACES_API_KEY`.
2. **Google Sheets service account** — In the same project: IAM → Service Accounts → Create. Create a JSON key, save as `outreach/service-account.json` (gitignored). Enable the Google Sheets API and Google Drive API.
3. **The sheet** — Create a new Google Sheet. Note its ID from the URL. **Share the sheet (Editor) with the service account email**. Put the ID in `.env` as `GOOGLE_SHEET_ID`. The tabs (`Prospects`, `Sent log`, `Meta`) auto-create on first run.
4. **Twilio** — Get an Account SID, Auth Token, and a Canadian long-code number. Put them in `.env`.

## Usage

```bash
# Scrape a single (city, trade)
outreach scrape --city "Brampton, ON" --trade roofer --limit 30

# Scrape everything in config/targets.yaml
outreach scrape --all

# Preview messages without sending
outreach send --limit 5 --dry-run

# Send up to 50 SMS to qualified `new` rows
outreach send --limit 50

# Filter to one trade
outreach send --trade roofer --limit 20

# Poll Twilio for replies (run on a cron, e.g. every 15 min)
outreach sync-replies
```

## Editing campaigns

- **Add cities/trades** → edit `config/targets.yaml`. No code change needed.
- **Tweak SMS copy** → edit `config/message_templates.yaml`. Bump `TEMPLATE_VERSION` in `.env` so the idempotency key in the Sent log records the new copy.
- **Skip a business** → in the sheet, change `status` from `new` to anything else (e.g. `skipped`).

## Compliance (CASL — Canada)

- Footer `" — VisualBuild. Reply STOP to opt out."` is auto-appended; do **not** add to templates.
- STOP / UNSUBSCRIBE / CANCEL / END / QUIT replies flip the row to `opted_out` on next `sync-replies`. Twilio also auto-blocks future sends from your number to opted-out recipients.
- Quiet hours default 9 AM – 6 PM `America/Toronto`. The `send` command refuses to run outside that window unless `--dry-run`.
- Daily cap defaults to 100 sends. Carrier filtering on Canadian long codes kicks in around 200–500/day.
- The `Sent log` tab is your CASL audit trail — keep it.

## Tests

```bash
pytest
```

Covers qualification rules, STOP detection, quiet hours, and throttle behavior. Tests do not hit any external APIs.

## Files

```
outreach/
  config/
    targets.yaml             # cities × trades
    message_templates.yaml   # SMS copy
  src/outreach/
    cli.py                   # `outreach` entry point
    settings.py              # env loader
    scrape/places.py         # Google Places client
    scrape/qualify.py        # filter logic
    sheets/client.py         # gspread wrapper
    sheets/schema.py         # column + status definitions
    sms/twilio_client.py     # Twilio send + inbound fetch
    sms/compliance.py        # CASL footer, STOP detect, quiet hours
    sms/throttle.py          # per-sec + daily caps
    templates.py             # render SMS from yaml
  tests/
```
