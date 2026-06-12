// Shared types for the Google Maps lead scraper.
// This module is CLI-only and must never be imported into the Next.js bundle.

/** A single scraped business lead. */
export interface Lead {
  /** Business name as shown on Google Maps. */
  name: string;
  /** Full street address (best-effort). */
  address: string;
  /** Phone number (best-effort, may be empty). */
  phone: string;
  /** Business website URL (empty if none listed). */
  website: string;
  /** Contact email discovered by crawling the website (empty if none found). */
  email: string;
  /** Average star rating, e.g. "4.7" (empty if none). */
  rating: string;
  /** Number of reviews, e.g. "128" (empty if none). */
  reviewCount: string;
  /** The business-type query this lead came from, e.g. "roofing contractor". */
  category: string;
  /** Canonical Google Maps URL for the place (used as the dedupe key). */
  mapsUrl: string;
  /** The location searched, e.g. "Austin, TX". */
  location: string;
  /** ISO timestamp of when the lead was scraped. */
  scrapedAt: string;
}

/** Resolved configuration for a single scraper run. */
export interface ScrapeConfig {
  /** Location to search within, e.g. "Austin, TX". Required. */
  location: string;
  /** Business types to search for. Defaults to DEFAULT_BUSINESS_TYPES. */
  types: string[];
  /** Max leads to collect per business type (0 = unlimited). */
  max: number;
  /** When true, skip the website email-crawl step. */
  noEmail: boolean;
  /** When true, run the browser with a visible window (debugging). */
  headful: boolean;
  /** When true, don't write to Google Sheets (still writes the JSON backup). */
  noSheet: boolean;
  /** Open this spreadsheet id directly instead of finding it by name. */
  sheetId?: string;
  /** Write a labelled separator row at the start of the run. */
  runHeader: boolean;
}
