// Email enrichment: Google Maps doesn't expose emails, so for each lead with a
// website we visit the site (homepage + a few likely contact paths) and pull a
// contact email from mailto: links and page text.

import type { Browser, Page } from "playwright";

import { SCRAPER_TUNABLES } from "./config";
import { hostOf } from "./maps";

const T = SCRAPER_TUNABLES;

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Substrings that mark an "email" as noise rather than a real contact address.
const JUNK_SUBSTRINGS = [
  "example.com",
  "sentry",
  "wixpress.com",
  "wix.com",
  "godaddy",
  "domain.com",
  "yourdomain",
  "email.com",
  "test.com",
  "cloudflare",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
];

/** True if the address looks like a real, contactable email. */
export function isPlausibleEmail(email: string): boolean {
  const lower = email.toLowerCase();
  if (lower.length > 100) return false;
  // Reject image-asset TLDs like "logo@2x.png".
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(lower)) return false;
  return !JUNK_SUBSTRINGS.some((bad) => lower.includes(bad));
}

/** Pull every plausible, de-duplicated email out of a blob of text. */
export function extractEmailsFromText(text: string): string[] {
  const matches = text.match(EMAIL_REGEX) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const email = raw.toLowerCase();
    if (seen.has(email) || !isPlausibleEmail(email)) continue;
    seen.add(email);
    out.push(email);
  }
  return out;
}

/** True if we shouldn't bother crawling this URL for an email. */
export function shouldSkipWebsite(url: string): boolean {
  if (!url) return true;
  const host = hostOf(url).toLowerCase();
  return T.skipEmailDomains.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Collect emails from the currently-loaded page (mailto links + body text). */
async function collectEmailsFromPage(page: Page): Promise<string[]> {
  const found: string[] = [];

  // mailto: links are the most reliable signal.
  const mailtos = await page
    .locator("a[href^='mailto:']")
    .evaluateAll((els) =>
      els.map((e) => (e as HTMLAnchorElement).getAttribute("href") || ""),
    )
    .catch(() => [] as string[]);
  for (const href of mailtos) {
    const addr = href.replace(/^mailto:/i, "").split("?")[0].trim();
    if (addr) found.push(addr);
  }

  // Fall back to scanning visible text.
  const text = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
  found.push(...extractEmailsFromText(text));

  return extractEmailsFromText(found.join(" "));
}

/**
 * Pick the best email for a site: prefer one on the site's own domain
 * (e.g. info@acme.com for acme.com), otherwise the first plausible one.
 */
function pickBest(emails: string[], siteHost: string): string {
  if (emails.length === 0) return "";
  const bareHost = siteHost.replace(/^www\./, "");
  const onDomain = emails.find((e) => e.split("@")[1]?.endsWith(bareHost));
  return onDomain ?? emails[0];
}

/**
 * Find a contact email for a website. Loads the homepage, then a few likely
 * contact paths, stopping at the first plausible address. Each navigation is
 * bounded by the per-site timeout so one slow site can't stall the run.
 * Uses its own page so a broken site can't corrupt the Maps session.
 */
export async function findEmailForSite(page: Page, websiteUrl: string): Promise<string> {
  if (shouldSkipWebsite(websiteUrl)) return "";

  let origin: string;
  try {
    origin = new URL(websiteUrl).origin;
  } catch {
    return "";
  }
  const siteHost = hostOf(websiteUrl);

  const candidates = [websiteUrl, ...T.emailContactPaths.map((p) => origin + p)];
  for (const url of candidates) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: T.emailCrawlTimeoutMs });
      const emails = await collectEmailsFromPage(page);
      const best = pickBest(emails, siteHost);
      if (best) return best;
    } catch {
      // Timeout / nav error / 404 — try the next candidate path.
    }
  }
  return "";
}

/** Open a dedicated page (separate context) for crawling business websites. */
export async function createEmailPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    userAgent: T.userAgent,
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
  });
  const page = await context.newPage();
  // Don't download heavy assets — we only need HTML/text for emails.
  await page.route("**/*", (route) => {
    const type = route.request().resourceType();
    if (type === "image" || type === "media" || type === "font") return route.abort();
    return route.continue();
  });
  return page;
}
