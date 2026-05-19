# Outreach pipeline

Internal sales tool for VisualBuild. Discovers exterior-renovation contractors
via the Google Places API, qualifies them, writes them to a Google Sheet, and
generates tappable `sms:` deeplinks so you can send messages **manually from
your own phone** with one tap per prospect.

> Not part of the pnpm workspace. Lives in its own Python project so the Node
> monorepo stays clean.

## How it works

1. `outreach scrape` — Google Places → qualify → append new rows to the `Prospects` tab.
2. `outreach prepare` — render the message + CASL footer, write an `sms:` HYPERLINK formula into each row, flip status to `ready`.
3. **On your phone** — open the Google Sheets app, find a `ready` row, tap the link in the `sms_link` column. Messages app opens with recipient + body pre-filled. Tap send.
4. `outreach mark-sent <place_id> …` — flip those rows from `ready` to `sent`.
5. Replies arrive in your normal Messages app. If someone says STOP, run `outreach skip <place_id>` so they're never re-targeted.

No Twilio, no carrier filtering, no A2P registration. SMS comes from your real number → higher trust, iMessage shows your name to other iPhone users.

> **Suggested**: get a second eSIM line or a Google Voice number for outreach so your personal number stays private. Whatever number you use, save it to your phone before sending so iMessage routes correctly.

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
3. **The sheet** — Create a new Google Sheet. Note its ID from the URL. **Share the sheet (Editor) with the service account email**. Put the ID in `.env` as `GOOGLE_SHEET_ID`. The `Prospects` tab auto-creates on first run.

## Usage

```bash
# Scrape a single (city, trade)
outreach scrape --city "Brampton, ON" --trade roofer --limit 30

# Scrape everything in config/targets.yaml
outreach scrape --all

# Prepare up to 50 qualified `new` rows for manual sending
outreach prepare --limit 50

# Filter to one trade
outreach prepare --trade roofer --limit 20

# After tapping Send on your phone:
outreach mark-sent ChIJxxx... ChIJyyy...

# Skip a row (e.g. they replied STOP, or you decide not to message them)
outreach skip ChIJxxx... --reason "opted out"
```

## Editing campaigns

- **Add cities/trades** → edit `config/targets.yaml`. No code change needed.
- **Tweak SMS copy** → edit `config/message_templates.yaml`. Bump `TEMPLATE_VERSION` in `.env` if you want to track template changes.

## Compliance notes (CASL — Canada)

You're sending manually but the law still applies.

- The footer `" — VisualBuild. Reply STOP to opt out."` is auto-appended to every prepared message body; don't add it to the templates.
- If someone replies STOP / UNSUBSCRIBE / CANCEL → run `outreach skip <place_id> --reason "STOP"` so they're not re-prepared.
- Send during reasonable hours (9 AM – 6 PM local). No code guard since you're driving — just don't tap Send at 2 AM.
- Keep the sheet as your audit trail. CASL record-keeping is on you (manual sending = manual records).

## Tests

```bash
pytest
```

Covers qualification rules, footer behavior, and `sms:` link encoding. Tests do not hit any external APIs.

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
    sms/compliance.py        # CASL footer
    sms/link.py              # `sms:` deeplink + HYPERLINK formula
    templates.py             # render SMS from yaml
  tests/
```
