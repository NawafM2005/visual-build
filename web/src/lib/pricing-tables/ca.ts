// CA per-square-foot installed-cost ranges in CAD. Built by applying a 1.1×
// materials markup to the US table to account for cross-border markup and
// CAD-vs-USD parity drift, then rounding to friendlier numbers. Refresh
// quarterly alongside us.ts.

import type { PricingTable, PricingEntry } from "./types";
import { US_PRICING } from "./us";

const MATERIALS_MULT = 1.1;
const LABOR_MULT = 1.0;

function caEntry(usEntry: PricingEntry): PricingEntry {
  return {
    materialsPerSqFt: {
      low: round2(usEntry.materialsPerSqFt.low * MATERIALS_MULT),
      mid: round2(usEntry.materialsPerSqFt.mid * MATERIALS_MULT),
      high: round2(usEntry.materialsPerSqFt.high * MATERIALS_MULT),
    },
    laborPerSqFt: {
      low: round2(usEntry.laborPerSqFt.low * LABOR_MULT),
      high: round2(usEntry.laborPerSqFt.high * LABOR_MULT),
    },
    notes: usEntry.notes,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const CA_PRICING: PricingTable = Object.fromEntries(
  Object.entries(US_PRICING).map(([catId, options]) => [
    catId,
    Object.fromEntries(
      Object.entries(options ?? {}).map(([optId, entry]) => [optId, caEntry(entry)]),
    ),
  ]),
);
