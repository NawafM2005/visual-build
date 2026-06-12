// Tunables and defaults for the Google Maps lead scraper.

/**
 * Default business types to scrape when --types is not supplied.
 *
 * Covers the full range of indoor + outdoor contractor trades — any business
 * that would show a customer a before/after photo is a target for our AI
 * home-transformation product. Note this is 22 queries, so a default run takes
 * a while; scope it with --max (cap per type) or --types (subset).
 */
export const DEFAULT_BUSINESS_TYPES = [
  // Outdoor / exterior
  "roofing contractor",
  "siding contractor",
  "exterior painting contractor",
  "driveway paving contractor",
  "concrete contractor",
  "interlocking & paver contractor",
  "landscaping company",
  "deck builder",
  "fence contractor",
  "masonry contractor",
  "window & door installer",
  "garage door company",
  // Indoor / interior
  "general contractor",
  "home renovation contractor",
  "kitchen remodeler",
  "bathroom remodeler",
  "basement finishing contractor",
  "flooring contractor",
  "painting contractor",
  "tiling contractor",
  "cabinet maker",
  "countertop installer",
];

/** Default email-crawl behaviour and timing knobs. */
export const SCRAPER_TUNABLES = {
  /** Google Maps base URL. */
  mapsUrl: "https://www.google.com/maps",

  /** Max number of scroll attempts before giving up on a results feed. */
  maxScrollAttempts: 400,
  /** Consecutive "no new cards" scrolls that signal the end of the list. */
  endOfListThreshold: 8,
  /** Pause (ms) after each feed scroll so new cards can load. */
  scrollDelayMs: 1500,

  /** Recreate the browser context after this many detail views (memory hygiene). */
  restartEvery: 25,
  /** Polite delay (ms) between opening individual business detail panels. */
  detailDelayMs: 600,
  /** Random extra delay (0..this ms) added to each detail open, to look less robotic. */
  detailJitterMs: 700,
  /** Pause (ms) between separate "<type> in <location>" queries. */
  queryDelayMs: 2500,

  /** Per-site hard timeout (ms) for the website email crawl. */
  emailCrawlTimeoutMs: 12_000,
  /** Relative paths to probe for a contact email when the homepage has none. */
  emailContactPaths: ["/contact", "/contact-us", "/about"],

  /** Domains we never bother crawling for emails (no useful contact). */
  skipEmailDomains: [
    "facebook.com",
    "instagram.com",
    "twitter.com",
    "x.com",
    "linkedin.com",
    "yelp.com",
    "tiktok.com",
    "youtube.com",
  ],

  /** Realistic desktop user-agent for the browser context. */
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
} as const;

/** Default name of the Google Sheet to append to (overridable via env). */
export const DEFAULT_SHEET_NAME = "Scraped";
