# Google Maps Lead Scraper

Scrapes Google Maps for businesses (default: contractors) in a location,
crawls each business website for a contact email, and appends the results to a
Google Sheet for outreach.

This is a **standalone CLI** in the monorepo (its own workspace package). It runs
a real browser (Playwright/Chromium), so run it **locally or on a worker** — not
on Vercel serverless.

## Install

From the repo root:

```bash
pnpm install
pnpm --filter scraper exec playwright install chromium   # one-time browser download
```

## Configure Google Sheets

The scraper appends to a Google Sheet using a **service account**.

1. **Create the sheet** at [sheets.google.com](https://sheets.google.com). Name it
   (e.g. `Scraped`); leave it empty — the scraper writes the header row itself.
2. **Create a Google Cloud project** at
   [console.cloud.google.com](https://console.cloud.google.com).
3. **APIs & Services → Library** → enable **Google Sheets API** and
   **Google Drive API** (Drive is needed to find the sheet by name).
4. **APIs & Services → Credentials → Create Credentials → Service account** →
   create it, then open it → **Keys → Add Key → Create new key → JSON**. A JSON
   file downloads.
5. **Share the sheet** with the service account's `client_email` (from the JSON)
   as **Editor**. *This is the step people forget.*
6. **Create `scraper/.env.local`** (copy from `.env.example`):

   ```bash
   # The whole service-account JSON on ONE line, wrapped in single quotes.
   GOOGLE_SHEETS_CREDENTIALS='{"type":"service_account",...,"private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",...}'
   SCRAPED_SHEET_NAME=Scraped
   ```

   The JSON must be a single line; keep the `\n` escapes inside `private_key`
   exactly as downloaded. `.env.local` is git-ignored.

## Run

From the repo root (`pnpm scrape -- …`) or from `scraper/` (`pnpm scrape -- …`):

```bash
# Default contractor trades in a location
pnpm scrape -- --location "Austin, TX"

# Specific trades, capped, writing to the sheet
pnpm scrape -- --location "Austin, TX" --types "roofing contractor,siding contractor" --max 25
```

### Options

| Flag | Description |
| --- | --- |
| `--location <text>` | **Required.** Location to search, e.g. `"Austin, TX"`. |
| `--types <list>` | Comma-separated business types. Defaults to the built-in contractor list. |
| `--max <n>` | Max leads per business type (`0` = unlimited). Default `0`. |
| `--no-email` | Skip the website email-crawl step (faster). |
| `--headful` | Show the browser window (debugging). |
| `--no-sheet` | Don't write to Sheets; still writes the JSON backup. |
| `--sheet-id <id>` | Open this spreadsheet id directly (skip the name lookup). |
| `--run-header` | Write a labelled separator row at the start of the run. |

## Output

- **Google Sheet** — one row per lead, columns: Name, Category, Location, Phone,
  Email, Website, Address, Rating, Reviews, Maps URL, Scraped At. Rows are
  appended live as they're found, so partial progress survives a crash.
- **JSON backup** — every run also writes `scraper/out/<location>-<date>.json`.

## Notes

- Google Maps' markup changes periodically. The CSS selectors are isolated in
  `src/maps.ts` and individually fault-tolerant, so breakage is contained and
  easy to patch.
- This is DOM scraping — keep volume/rate modest. Built-in throttling and
  periodic browser restarts reduce blocking but don't make it unlimited.
- Email coverage is best-effort: many sites hide email behind contact forms;
  those leads keep their phone + website with a blank email.
