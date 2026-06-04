// Shared types for the per-country pricing tables and the estimateForCategory
// engine. Keep this file lean — it's imported by both the server (API route)
// and the client (modal renders the breakdown).

import type { CategoryId } from "@/lib/categories";

export type PricingEntry = {
  // Per-square-foot materials cost in the country's currency.
  materialsPerSqFt: { low: number; mid: number; high: number };
  // Per-square-foot installed-labor cost.
  laborPerSqFt: { low: number; high: number };
  // Optional human-readable note shown in the breakdown (e.g. "includes tear-off").
  notes?: string;
};

// Map every option in the live CATEGORIES config to a PricingEntry.
// Use a Record<CategoryId, Record<OptionId, PricingEntry>> shape so missing
// options surface as TypeScript / runtime undefineds rather than wrong prices.
export type PricingTable = Partial<Record<CategoryId, Record<string, PricingEntry>>>;

export type EstimateLineItem = {
  label: string;
  qty: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
};

export type Estimate = {
  currency: "USD" | "CAD";
  areaSqFt: number;
  materials: EstimateLineItem[];
  laborLow: number;
  laborHigh: number;
  totalLow: number;
  totalHigh: number;
  notes?: string;
};
