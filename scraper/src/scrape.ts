/**
 * Google Maps lead scraper — CLI entry point.
 *
 * Scrapes Google Maps for businesses (default: contractors) in a location,
 * enriches them with a contact email crawled from their website, and appends
 * the results to a Google Sheet for later outreach.
 *
 * Run:  npm run scrape -- --location "Austin, TX" [--types "roofing contractor,siding contractor"] [--max 20] [--no-email] [--headful]
 *
 * This is a long-running browser job — run it locally or on a worker, never on
 * Vercel serverless.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { DEFAULT_BUSINESS_TYPES } from "./config";
import { SCRAPER_TUNABLES } from "./config";
import { createEmailPage, findEmailForSite } from "./email";
import { jitteredDelay, launchBrowser, nameAddressKey, placeKey, scrapeQuery } from "./maps";
import { appendLead, appendRunHeader, loadExistingKeys, openSheet } from "./sheets";
import type { Lead, ScrapeConfig } from "./types";

function parseConfig(): ScrapeConfig {
  // Strip a leading "--" that npm/pnpm forward when args are passed through
  // (e.g. `pnpm scrape -- --location ...`), which parseArgs would reject.
  const rawArgs = process.argv.slice(2);
  const args = rawArgs[0] === "--" ? rawArgs.slice(1) : rawArgs;

  const { values } = parseArgs({
    args,
    options: {
      location: { type: "string" },
      types: { type: "string" },
      max: { type: "string" },
      "no-email": { type: "boolean", default: false },
      headful: { type: "boolean", default: false },
      "no-sheet": { type: "boolean", default: false },
      "sheet-id": { type: "string" },
      "run-header": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) {
    printUsage();
    process.exit(0);
  }

  const location = values.location?.trim();
  if (!location) {
    printUsage();
    console.error("\n✖ --location is required (e.g. --location \"Austin, TX\").");
    process.exit(1);
  }

  const types = values.types
    ? values.types
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [...DEFAULT_BUSINESS_TYPES];

  if (types.length === 0) {
    console.error("✖ --types was provided but empty.");
    process.exit(1);
  }

  let max = 0;
  if (values.max !== undefined) {
    max = Number.parseInt(values.max, 10);
    if (!Number.isFinite(max) || max < 0) {
      console.error("✖ --max must be a non-negative integer.");
      process.exit(1);
    }
  }

  return {
    location,
    types,
    max,
    noEmail: values["no-email"] ?? false,
    headful: values.headful ?? false,
    noSheet: values["no-sheet"] ?? false,
    sheetId: values["sheet-id"],
    runHeader: values["run-header"] ?? false,
  };
}

function printUsage(): void {
  console.log(
    `Google Maps lead scraper

Usage:
  npm run scrape -- --location "Austin, TX" [options]

Options:
  --location <text>   Location to search within (required), e.g. "Austin, TX"
  --types <list>      Comma-separated business types. Defaults to the built-in
                      contractor list (${DEFAULT_BUSINESS_TYPES.length} trades).
  --max <n>           Max leads per business type (0 = unlimited). Default 0.
  --no-email          Skip the website email-crawl step.
  --headful           Show the browser window (debugging).
  --no-sheet          Don't write to Google Sheets (still writes a JSON backup).
  --sheet-id <id>     Open this spreadsheet id directly (skip name lookup).
  --run-header        Write a labelled separator row at the start of the run.
  --help              Show this help.`,
  );
}

/** Stable dedupe key for a lead: the place id from its Maps URL, else name+address. */
function leadKey(lead: Lead): string {
  return placeKey(lead.mapsUrl) || nameAddressKey(lead.name, lead.address);
}

async function main(): Promise<void> {
  const config = parseConfig();

  console.log("Google Maps lead scraper — run plan");
  console.log("───────────────────────────────────");
  console.log(`Location:     ${config.location}`);
  console.log(`Max per type: ${config.max === 0 ? "unlimited" : config.max}`);
  console.log(`Email crawl:  ${config.noEmail ? "disabled" : "enabled"}`);
  console.log(`Sheet:        ${config.noSheet ? "disabled (JSON backup only)" : "enabled"}`);
  console.log(`Browser:      ${config.headful ? "headful (visible)" : "headless"}`);
  console.log(`\nQueries (${config.types.length}):`);
  for (const type of config.types) {
    console.log(`  • "${type} in ${config.location}"`);
  }

  const seen = new Set<string>();
  const leads: Lead[] = [];
  const perType: Record<string, { found: number; new: number }> = {};

  // Graceful Ctrl-C: first press finishes the current lead and writes the
  // backup/summary; a second press exits immediately.
  let stopRequested = false;
  process.on("SIGINT", () => {
    if (stopRequested) {
      console.log("\n⏹ Forcing exit.");
      process.exit(130);
    }
    stopRequested = true;
    console.log("\n⏹ Ctrl-C — finishing the current lead, then wrapping up (Ctrl-C again to force).");
  });

  // Connect to the sheet up front so bad credentials fail before we scrape.
  const sheet = config.noSheet ? null : await openSheet(config.sheetId);
  if (sheet) {
    // Cross-run dedupe: seed `seen` with leads already in the sheet.
    const existing = await loadExistingKeys(sheet);
    existing.forEach((k) => seen.add(k));
    if (existing.size > 0) console.log(`   (${existing.size} existing leads loaded — will skip duplicates)`);
  }
  if (sheet && config.runHeader) {
    await appendRunHeader(sheet, `SCRAPE: ${config.location}`);
  }

  const browser = await launchBrowser(config.headful);
  // A dedicated page (separate context) for crawling business websites, so a
  // broken site can't corrupt the Maps session.
  const emailPage = config.noEmail ? null : await createEmailPage(browser);
  const enrich = emailPage
    ? async (lead: Lead) => {
        if (lead.website) lead.email = await findEmailForSite(emailPage, lead.website);
      }
    : undefined;

  try {
    for (let t = 0; t < config.types.length; t++) {
      if (stopRequested) break;
      const type = config.types[t];
      const found = await scrapeQuery(
        browser,
        type,
        config.location,
        config.max,
        async (lead) => {
          // Duplicate if the place id OR the name+address is already known.
          const pk = placeKey(lead.mapsUrl);
          const nk = nameAddressKey(lead.name, lead.address);
          if (seen.has(pk) || seen.has(nk)) return;
          seen.add(pk);
          seen.add(nk);
          leads.push(lead);
          // Append live so partial progress survives a crash.
          if (sheet) {
            try {
              await appendLead(sheet, lead);
            } catch (err) {
              console.log(`  ! sheet append failed: ${(err as Error).message}`);
            }
          }
        },
        enrich,
        () => stopRequested,
        (url) => seen.has(placeKey(url)),
      );
      const added = found.filter((l) => leads.includes(l)).length;
      perType[type] = { found: found.length, new: added };

      // Pause between queries (skip after the last one / when stopping).
      if (!stopRequested && t < config.types.length - 1) {
        await jitteredDelay(SCRAPER_TUNABLES.queryDelayMs, SCRAPER_TUNABLES.detailJitterMs);
      }
    }
  } finally {
    await browser.close();
  }

  console.log("\n─── Summary ───");
  for (const type of config.types) {
    const s = perType[type] ?? { found: 0, new: 0 };
    console.log(`  ${type}: ${s.found} found, ${s.new} new`);
  }
  console.log(`  Total unique leads: ${leads.length}`);
  if (!config.noEmail) {
    const withEmail = leads.filter((l) => l.email).length;
    console.log(`  With email: ${withEmail}/${leads.length}`);
  }

  if (leads.length > 0) {
    const backupPath = writeBackup(config.location, leads);
    console.log(`  JSON backup: ${backupPath}`);
  } else {
    console.log("  JSON backup: skipped (no new leads)");
  }
  if (sheet) console.log("  ✓ Appended to Google Sheet");
}

/** Write all leads to scraper/out/<location>-<date>.json as a local backup. */
function writeBackup(location: string, leads: Lead[]): string {
  const slug = location.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const date = new Date().toISOString().slice(0, 10);
  const dir = path.join(process.cwd(), "out");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${slug}-${date}.json`);
  writeFileSync(file, JSON.stringify(leads, null, 2));
  return path.relative(process.cwd(), file);
}

main().catch((err) => {
  console.error("\n✖ Scraper failed:", err);
  process.exit(1);
});
