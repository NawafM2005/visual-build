// Google Sheets output: authenticate with a service account, open the target
// spreadsheet (by name via the Drive API, or by an explicit id), make sure a
// header row exists, and append leads one row at a time.

import { GoogleSpreadsheet, type GoogleSpreadsheetWorksheet } from "google-spreadsheet";
import { JWT } from "google-auth-library";

import { DEFAULT_SHEET_NAME } from "./config";
import { nameAddressKey, placeKey } from "./maps";
import type { Lead } from "./types";

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive",
];

/** Column order written to the sheet. */
export const HEADERS = [
  "Name",
  "Category",
  "Location",
  "Phone",
  "Email",
  "Website",
  "Address",
  "Rating",
  "Reviews",
  "Maps URL",
  "Scraped At",
] as const;

/** Map a Lead to a header-keyed row object. */
function leadToRow(lead: Lead): Record<string, string> {
  return {
    Name: lead.name,
    Category: lead.category,
    Location: lead.location,
    Phone: lead.phone,
    Email: lead.email,
    Website: lead.website,
    Address: lead.address,
    Rating: lead.rating,
    Reviews: lead.reviewCount,
    "Maps URL": lead.mapsUrl,
    "Scraped At": lead.scrapedAt,
  };
}

/** Build a JWT auth client from the service-account JSON in the environment. */
function getAuth(): JWT {
  const raw = process.env.GOOGLE_SHEETS_CREDENTIALS;
  if (!raw) {
    throw new Error(
      "GOOGLE_SHEETS_CREDENTIALS is not set. Add the service-account JSON to scraper/.env.local (see scraper/README.md).",
    );
  }
  let creds: { client_email: string; private_key: string };
  try {
    creds = JSON.parse(raw);
  } catch (e) {
    throw new Error(`GOOGLE_SHEETS_CREDENTIALS is not valid JSON: ${(e as Error).message}`);
  }
  return new JWT({ email: creds.client_email, key: creds.private_key, scopes: SCOPES });
}

/** Look up a spreadsheet id by name via the Drive API. */
async function findSpreadsheetIdByName(auth: JWT, name: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${name.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`,
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`;
  const res = await auth.request<{ files: { id: string; name: string }[] }>({ url });
  const files = res.data.files ?? [];
  if (files.length === 0) {
    const email = (auth as unknown as { email: string }).email;
    throw new Error(
      `No spreadsheet named "${name}" is visible to the service account. Create it and share it (Editor) with ${email}.`,
    );
  }
  return files[0].id;
}

/**
 * Connect to the target sheet and ensure it has our header row.
 * Opens by `sheetId` if given, otherwise finds the sheet by name
 * (SCRAPED_SHEET_NAME env, default "Scraped").
 */
export async function openSheet(sheetId?: string): Promise<GoogleSpreadsheetWorksheet> {
  const auth = getAuth();
  const name = process.env.SCRAPED_SHEET_NAME || DEFAULT_SHEET_NAME;
  const id = sheetId || (await findSpreadsheetIdByName(auth, name));

  const doc = new GoogleSpreadsheet(id, auth);
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];

  // Ensure a header row exists; write ours if the sheet is empty.
  // loadHeaderRow() throws on an empty sheet, and the headerValues getter
  // throws until a load succeeds — so gate the check on the load result.
  let hasHeader = false;
  try {
    await sheet.loadHeaderRow();
    hasHeader = sheet.headerValues.length > 0;
  } catch {
    hasHeader = false;
  }
  if (!hasHeader) {
    await sheet.setHeaderRow([...HEADERS]);
  }

  console.log(`📊 Connected to "${doc.title}" → tab "${sheet.title}"`);
  return sheet;
}

/**
 * Read existing rows and return a set of dedupe keys so re-running only appends
 * net-new leads. Adds BOTH the stable place id (from the Maps URL) and the
 * name+address key per row, matching the dedupe logic in scrape.ts.
 */
export async function loadExistingKeys(sheet: GoogleSpreadsheetWorksheet): Promise<Set<string>> {
  const keys = new Set<string>();
  const rows = await sheet.getRows().catch(() => []);
  for (const row of rows) {
    const mapsUrl = (row.get("Maps URL") || "").trim();
    const name = (row.get("Name") || "").trim();
    const address = (row.get("Address") || "").trim();
    if (mapsUrl) keys.add(placeKey(mapsUrl));
    if (name || address) keys.add(nameAddressKey(name, address));
  }
  return keys;
}

/**
 * Append a single lead as a row. Uses raw input so values starting with "+",
 * "=", "-" or "@" (e.g. phone numbers like "+1 512-...") aren't misread by
 * Sheets as formulas.
 */
export async function appendLead(sheet: GoogleSpreadsheetWorksheet, lead: Lead): Promise<void> {
  await sheet.addRow(leadToRow(lead), { raw: true });
}

/** Write a labelled separator row marking the start of a run (optional). */
export async function appendRunHeader(
  sheet: GoogleSpreadsheetWorksheet,
  label: string,
): Promise<void> {
  await sheet.addRow([`=== ${label} | ${new Date().toISOString()} ===`], { raw: true });
}
