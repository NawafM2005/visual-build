// Pricing engine — composes a per-country PricingEntry + estimated area into
// an itemized Estimate. Server side only writes the resulting Estimate to the
// `estimates` table; the modal renders it client-side.

import type { CategoryId } from "@/lib/categories";
import { CATEGORIES, getOption } from "@/lib/categories";
import { CA_PRICING } from "./ca";
import { US_PRICING } from "./us";
import { resolveOptionId } from "./legacy-options";
import type { Estimate, PricingEntry } from "./types";

export type Country = "US" | "CA";

export function getPricingEntry(
  categoryId: CategoryId,
  optionId: string,
  country: Country,
): PricingEntry | undefined {
  const table = country === "US" ? US_PRICING : CA_PRICING;
  // Past generations may still carry pre-v6 option IDs (Stage 7 refresh
  // replaced the original 5 categories' option arrays). Map them to the
  // closest current ID so historical generations still get an estimate.
  const resolved = resolveOptionId(categoryId, optionId);
  return table[categoryId]?.[resolved];
}

function categoryLabel(categoryId: CategoryId): string {
  return CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

function optionLabel(categoryId: CategoryId, optionId: string): string {
  // Try the original id first (still valid for current-gen generations), then
  // the resolved id (legacy mapping) before falling back to the raw string.
  const direct = getOption(categoryId, optionId)?.label;
  if (direct) return direct;
  const resolved = resolveOptionId(categoryId, optionId);
  return getOption(categoryId, resolved)?.label ?? optionId;
}

export function estimateForCategory(
  categoryId: CategoryId,
  optionId: string,
  areaSqFt: number,
  country: Country,
): Estimate | { error: string } {
  const entry = getPricingEntry(categoryId, optionId, country);
  if (!entry) {
    return {
      error: `No pricing data for ${categoryLabel(categoryId)} / ${optionLabel(categoryId, optionId)} in ${country}`,
    };
  }

  const matLow = round2(entry.materialsPerSqFt.low * areaSqFt);
  const matMid = round2(entry.materialsPerSqFt.mid * areaSqFt);
  const matHigh = round2(entry.materialsPerSqFt.high * areaSqFt);
  const labLow = round2(entry.laborPerSqFt.low * areaSqFt);
  const labHigh = round2(entry.laborPerSqFt.high * areaSqFt);

  return {
    currency: country === "US" ? "USD" : "CAD",
    areaSqFt: round2(areaSqFt),
    materials: [
      {
        label: `${optionLabel(categoryId, optionId)} — low`,
        qty: areaSqFt,
        unit: "sq ft",
        unitPrice: entry.materialsPerSqFt.low,
        subtotal: matLow,
      },
      {
        label: `${optionLabel(categoryId, optionId)} — typical`,
        qty: areaSqFt,
        unit: "sq ft",
        unitPrice: entry.materialsPerSqFt.mid,
        subtotal: matMid,
      },
      {
        label: `${optionLabel(categoryId, optionId)} — high`,
        qty: areaSqFt,
        unit: "sq ft",
        unitPrice: entry.materialsPerSqFt.high,
        subtotal: matHigh,
      },
    ],
    laborLow: labLow,
    laborHigh: labHigh,
    totalLow: round2(matLow + labLow),
    totalHigh: round2(matHigh + labHigh),
    notes: entry.notes,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
