// Google Maps scraping core (Playwright).
//
// Strategy: search "<type> in <location>", scroll the results feed to collect
// every place URL, then visit each place page and read its detail panel.
// Visiting place URLs directly (rather than clicking cards) avoids stale-element
// churn and makes each extraction independent and restartable.

import { chromium, type Browser, type Page } from "playwright";

import { SCRAPER_TUNABLES } from "./config";
import type { Lead } from "./types";

const T = SCRAPER_TUNABLES;

/** Sleep helper. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Sleep for `base` plus a random 0..`jitter` ms, to look less robotic. */
export function jitteredDelay(base: number, jitter: number): Promise<void> {
  return delay(base + Math.floor(Math.random() * jitter));
}

/** Launch a Chromium browser. */
export function launchBrowser(headful: boolean): Promise<Browser> {
  return chromium.launch({
    headless: !headful,
    args: ["--disable-blink-features=AutomationControlled", "--no-sandbox"],
  });
}

/** Open a fresh page with a realistic desktop context. */
export async function createPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    userAgent: T.userAgent,
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
  });
  return context.newPage();
}

/** Dismiss Google's cookie-consent dialog if it appears. */
async function dismissConsent(page: Page): Promise<void> {
  const selectors = [
    "button[aria-label='Accept all']",
    "button[aria-label='Reject all']",
    "form[action*='consent'] button",
  ];
  for (const selector of selectors) {
    const button = page.locator(selector).first();
    if (await button.count().catch(() => 0)) {
      await button.click({ timeout: 3000 }).catch(() => {});
      await delay(1000);
      return;
    }
  }
}

/**
 * Run a search and wait for the results feed.
 * Returns "feed" for a list of results, or "detail" when Maps jumped straight
 * to a single place (some specific queries do this).
 */
export async function searchMaps(page: Page, query: string): Promise<"feed" | "detail"> {
  await page.goto(T.mapsUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await dismissConsent(page);

  const searchBox = page.locator("input[name='q'], input#searchboxinput").first();
  await searchBox.waitFor({ state: "visible", timeout: 30_000 });
  await searchBox.fill(query);
  await searchBox.press("Enter");

  // Either the feed (list) or a single place detail (h1) will appear.
  const feed = page.locator("div[role='feed']");
  const detailName = page.locator("h1.DUwDvf");
  try {
    await Promise.race([
      feed.waitFor({ state: "visible", timeout: 30_000 }),
      detailName.waitFor({ state: "visible", timeout: 30_000 }),
    ]);
  } catch {
    // Neither showed up — treat as empty feed; caller will get zero cards.
  }
  return (await feed.count().catch(() => 0)) > 0 ? "feed" : "detail";
}

/**
 * Scroll the results feed until no new place cards appear (or we hit `max`),
 * collecting unique place URLs.
 */
export async function collectPlaceUrls(page: Page, max: number): Promise<string[]> {
  const feed = page.locator("div[role='feed']");
  const seen = new Set<string>();
  let stagnant = 0;

  for (let attempt = 0; attempt < T.maxScrollAttempts; attempt++) {
    const hrefs = await page
      .locator("a.hfpxzc")
      .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href))
      .catch(() => [] as string[]);

    const before = seen.size;
    for (const href of hrefs) {
      if (href) seen.add(normalizeUrl(href));
    }

    if (max > 0 && seen.size >= max) {
      return [...seen].slice(0, max);
    }

    stagnant = seen.size === before ? stagnant + 1 : 0;
    if (stagnant >= T.endOfListThreshold) break;

    await feed
      .evaluate((el) => el.scrollTo(0, el.scrollHeight))
      .catch(() => {});
    await delay(T.scrollDelayMs);
  }

  return max > 0 ? [...seen].slice(0, max) : [...seen];
}

/** Strip query/hash so the same place compares equal across cards. */
function normalizeUrl(url: string): string {
  return url.split("?")[0].split("#")[0];
}

/**
 * Stable dedupe key for a place, independent of which search surfaced it.
 * Google encodes search context into result URLs, so the full URL differs for
 * the same business across categories — but the embedded place identifier does
 * not. Prefer the feature id (!1s0x…:0x…), then the place id (!19sChIJ…), and
 * fall back to the normalized URL if neither is present.
 */
export function placeKey(url: string): string {
  const ftid = url.match(/!1s(0x[0-9a-fA-F]+:0x[0-9a-fA-F]+)/);
  if (ftid) return ftid[1].toLowerCase();
  const placeId = url.match(/!19s([A-Za-z0-9_-]+)/);
  if (placeId) return placeId[1];
  return normalizeUrl(url);
}

/** Secondary dedupe key from a business's name + address (whitespace-normalized). */
export function nameAddressKey(name: string, address: string): string {
  return `${name}|${address}`.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Hostname of a URL, or the raw string if it can't be parsed. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Read one field via a locator, returning "" on any failure. */
async function readText(page: Page, selector: string): Promise<string> {
  try {
    const loc = page.locator(selector).first();
    if (!(await loc.count())) return "";
    return ((await loc.textContent({ timeout: 2000 })) ?? "").trim();
  } catch {
    return "";
  }
}

/** Read an aria-label attribute, optionally stripping a leading prefix. */
async function readAriaLabel(page: Page, selector: string, stripPrefix?: string): Promise<string> {
  try {
    const loc = page.locator(selector).first();
    if (!(await loc.count())) return "";
    let label = (await loc.getAttribute("aria-label", { timeout: 2000 })) ?? "";
    if (stripPrefix && label.startsWith(stripPrefix)) label = label.slice(stripPrefix.length);
    return label.trim();
  } catch {
    return "";
  }
}

/**
 * Navigate to a place URL and extract its detail fields into a Lead
 * (email is filled later in Stage 3). Returns null if no name resolves.
 */
export async function extractDetail(
  page: Page,
  placeUrl: string,
  category: string,
  location: string,
): Promise<Lead | null> {
  await page.goto(placeUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.locator("h1.DUwDvf").first().waitFor({ state: "visible", timeout: 15_000 });

  const name = await readText(page, "h1.DUwDvf");
  if (!name) return null;

  const address = await readAriaLabel(page, "button[data-item-id='address']", "Address: ");
  const phone = await readAriaLabel(page, "button[data-item-id^='phone']", "Phone: ");

  let website = "";
  try {
    const link = page.locator("a[data-item-id='authority']").first();
    if (await link.count()) website = (await link.getAttribute("href")) ?? "";
  } catch {
    // no website listed
  }

  // Rating + review count live in the "F7nice" header block. The rating is
  // reliable; the count is shown inconsistently, so treat it as best-effort.
  const rating = await readText(page, "div.F7nice span[aria-hidden='true']");
  const f7Text = await readText(page, "div.F7nice");
  const reviewCount = (f7Text.match(/\(([\d,]+)\)/)?.[1] ?? f7Text.match(/([\d,]+)\s*reviews?/i)?.[1] ?? "").replace(/,/g, "");

  return {
    name,
    address,
    phone,
    website,
    email: "",
    rating,
    reviewCount,
    category,
    mapsUrl: normalizeUrl(placeUrl),
    location,
    scrapedAt: new Date().toISOString(),
  };
}

export interface ScrapeQueryResult {
  leads: Lead[];
}

/**
 * Scrape a single "<type> in <location>" query: search, collect place URLs,
 * then extract each place. Recreates the page periodically (memory hygiene)
 * and on crash, resuming with the remaining URLs.
 */
export async function scrapeQuery(
  browser: Browser,
  type: string,
  location: string,
  max: number,
  onLead: (lead: Lead) => void | Promise<void>,
  enrich?: (lead: Lead) => Promise<void>,
  shouldStop?: () => boolean,
  skipUrl?: (url: string) => boolean,
): Promise<Lead[]> {
  const query = `${type} in ${location}`;
  let page = await createPage(browser);
  const leads: Lead[] = [];

  console.log(`\n▶ "${query}"`);
  const mode = await searchMaps(page, query);

  let urls: string[];
  if (mode === "detail") {
    urls = [normalizeUrl(page.url())];
  } else {
    urls = await collectPlaceUrls(page, max);
  }
  // Skip places already collected this run or already in the sheet.
  const newUrls = skipUrl ? urls.filter((u) => !skipUrl(u)) : urls;
  const skipped = urls.length - newUrls.length;
  console.log(
    `  found ${urls.length} place${urls.length === 1 ? "" : "s"}` +
      (skipped ? ` (${skipped} already known)` : "") +
      ` — extracting ${newUrls.length}…`,
  );
  urls = newUrls;

  for (let i = 0; i < urls.length; i++) {
    if (shouldStop?.()) {
      console.log("  ⏹ stop requested — finishing up.");
      break;
    }

    // Periodically recreate the page to keep memory in check.
    if (i > 0 && i % T.restartEvery === 0) {
      await page.context().close().catch(() => {});
      page = await createPage(browser);
    }

    try {
      const lead = await extractDetail(page, urls[i], type, location);
      if (lead) {
        if (enrich) await enrich(lead);
        leads.push(lead);
        await onLead(lead);
        const bits = [
          lead.phone || "no phone",
          lead.email || "no email",
          lead.rating ? `★${lead.rating}${lead.reviewCount ? `(${lead.reviewCount})` : ""}` : "no rating",
          lead.website ? hostOf(lead.website) : "no website",
        ];
        console.log(`  [${leads.length}] ${lead.name} — ${bits.join(" · ")}`);
      }
    } catch (err) {
      // On any failure, recreate the page and skip this place.
      console.log(`  ! skipped (${(err as Error).message.split("\n")[0]})`);
      await page.context().close().catch(() => {});
      page = await createPage(browser);
    }

    await jitteredDelay(T.detailDelayMs, T.detailJitterMs);
  }

  await page.context().close().catch(() => {});
  return leads;
}
