// US per-square-foot installed-cost ranges in USD. Sourced from typical 2026
// residential ranges (HomeAdvisor, Angi, regional contractor surveys). These
// are ROUGH planning numbers — every estimate carries a low/high range and a
// disclaimer pointing the customer to a site visit for a binding quote.
// Refresh quarterly.

import type { PricingTable } from "./types";

export const US_PRICING: PricingTable = {
  // ─── Original 5 (refreshed option IDs in v6) ──────────────────────────
  roof: {
    "charcoal-architectural":     { materialsPerSqFt: { low: 1.50, mid: 2.25, high: 3.00 }, laborPerSqFt: { low: 2.00, high: 3.50 }, notes: "Architectural asphalt; includes tear-off + underlayment" },
    "weathered-wood-asphalt":     { materialsPerSqFt: { low: 1.50, mid: 2.30, high: 3.10 }, laborPerSqFt: { low: 2.00, high: 3.50 }, notes: "Architectural asphalt; includes tear-off + underlayment" },
    "slate-grey-architectural":   { materialsPerSqFt: { low: 1.50, mid: 2.25, high: 3.00 }, laborPerSqFt: { low: 2.00, high: 3.50 }, notes: "Architectural asphalt; includes tear-off + underlayment" },
    "standing-seam-black":        { materialsPerSqFt: { low: 6.00, mid: 9.00, high: 14.00 }, laborPerSqFt: { low: 4.00, high: 7.00 }, notes: "Standing-seam metal; pre-finished panels" },
    "terracotta-clay-tile":       { materialsPerSqFt: { low: 8.00, mid: 12.00, high: 18.00 }, laborPerSqFt: { low: 5.00, high: 9.00 }, notes: "Clay tile; requires reinforced structure" },
  },
  driveway: {
    "smooth-asphalt":             { materialsPerSqFt: { low: 2.50, mid: 4.00, high: 6.00 }, laborPerSqFt: { low: 1.50, high: 3.00 }, notes: "Includes base prep + sealing" },
    "exposed-aggregate-concrete": { materialsPerSqFt: { low: 6.00, mid: 9.00, high: 14.00 }, laborPerSqFt: { low: 3.50, high: 6.00 } },
    "charcoal-concrete-pavers":   { materialsPerSqFt: { low: 10.00, mid: 15.00, high: 22.00 }, laborPerSqFt: { low: 6.00, high: 12.00 } },
    "herringbone-clay-brick":     { materialsPerSqFt: { low: 12.00, mid: 18.00, high: 26.00 }, laborPerSqFt: { low: 8.00, high: 14.00 } },
    "slate-stamped-concrete":     { materialsPerSqFt: { low: 8.00, mid: 12.00, high: 18.00 }, laborPerSqFt: { low: 4.00, high: 7.00 }, notes: "Includes stamp + integral color" },
  },
  "front-door": {
    "matte-black-modern":         { materialsPerSqFt: { low: 60.00, mid: 90.00, high: 140.00 }, laborPerSqFt: { low: 12.00, high: 25.00 }, notes: "Per-sq-ft basis; expect ~$1,500–$3,500 installed for typical 21-sq-ft door" },
    "white-craftsman":            { materialsPerSqFt: { low: 50.00, mid: 75.00, high: 110.00 }, laborPerSqFt: { low: 10.00, high: 22.00 } },
    "walnut-stained-vertical-lite": { materialsPerSqFt: { low: 90.00, mid: 140.00, high: 220.00 }, laborPerSqFt: { low: 12.00, high: 28.00 } },
    "forest-green-six-panel":     { materialsPerSqFt: { low: 40.00, mid: 65.00, high: 95.00 }, laborPerSqFt: { low: 10.00, high: 22.00 } },
    "charcoal-flush-modern":      { materialsPerSqFt: { low: 70.00, mid: 110.00, high: 170.00 }, laborPerSqFt: { low: 12.00, high: 28.00 } },
  },
  "garage-door": {
    "matte-black-long-panel":     { materialsPerSqFt: { low: 12.00, mid: 18.00, high: 26.00 }, laborPerSqFt: { low: 4.00, high: 7.00 }, notes: "Insulated steel long-panel" },
    "walnut-carriage":            { materialsPerSqFt: { low: 18.00, mid: 28.00, high: 42.00 }, laborPerSqFt: { low: 4.00, high: 7.00 }, notes: "Faux-wood composite carriage" },
    "white-carriage-windowed":    { materialsPerSqFt: { low: 12.00, mid: 18.00, high: 26.00 }, laborPerSqFt: { low: 4.00, high: 7.00 } },
    "frosted-glass-aluminum":     { materialsPerSqFt: { low: 32.00, mid: 50.00, high: 80.00 }, laborPerSqFt: { low: 5.00, high: 10.00 } },
    "charcoal-modern-flush":      { materialsPerSqFt: { low: 14.00, mid: 22.00, high: 32.00 }, laborPerSqFt: { low: 4.00, high: 7.00 } },
  },
  windows: {
    "black-slim-modern":          { materialsPerSqFt: { low: 60.00, mid: 90.00, high: 140.00 }, laborPerSqFt: { low: 15.00, high: 30.00 }, notes: "Per-window basis; ~$700–$1,800 each" },
    "white-double-hung-grid":     { materialsPerSqFt: { low: 35.00, mid: 55.00, high: 80.00 }, laborPerSqFt: { low: 12.00, high: 25.00 } },
    "bronze-warm-modern":         { materialsPerSqFt: { low: 55.00, mid: 85.00, high: 130.00 }, laborPerSqFt: { low: 15.00, high: 28.00 } },
    "black-colonial-grid":        { materialsPerSqFt: { low: 45.00, mid: 70.00, high: 105.00 }, laborPerSqFt: { low: 12.00, high: 25.00 } },
    "white-casement":             { materialsPerSqFt: { low: 40.00, mid: 60.00, high: 90.00 }, laborPerSqFt: { low: 12.00, high: 25.00 } },
  },

  // ─── New exterior categories ──────────────────────────────────────────
  siding: {
    "vinyl-white":                { materialsPerSqFt: { low: 3.00, mid: 5.00, high: 8.00 }, laborPerSqFt: { low: 2.50, high: 5.00 } },
    "brick-veneer-red":           { materialsPerSqFt: { low: 8.00, mid: 13.00, high: 20.00 }, laborPerSqFt: { low: 7.00, high: 12.00 } },
    "stucco-cream":               { materialsPerSqFt: { low: 5.00, mid: 8.00, high: 12.00 }, laborPerSqFt: { low: 4.00, high: 8.00 } },
    "fiber-cement-grey":          { materialsPerSqFt: { low: 4.50, mid: 7.00, high: 11.00 }, laborPerSqFt: { low: 4.00, high: 8.00 }, notes: "Hardie-board class" },
    "board-batten-black":         { materialsPerSqFt: { low: 5.00, mid: 8.00, high: 12.00 }, laborPerSqFt: { low: 4.50, high: 9.00 } },
  },
  "exterior-paint": {
    "warm-white":                 { materialsPerSqFt: { low: 0.50, mid: 0.75, high: 1.10 }, laborPerSqFt: { low: 1.50, high: 3.50 }, notes: "Includes prep + 2 coats" },
    "charcoal":                   { materialsPerSqFt: { low: 0.55, mid: 0.85, high: 1.25 }, laborPerSqFt: { low: 1.50, high: 3.50 } },
    "sage-green":                 { materialsPerSqFt: { low: 0.55, mid: 0.85, high: 1.25 }, laborPerSqFt: { low: 1.50, high: 3.50 } },
    "navy-blue":                  { materialsPerSqFt: { low: 0.60, mid: 0.95, high: 1.40 }, laborPerSqFt: { low: 1.50, high: 3.50 } },
  },
  fence: {
    "wood-privacy":               { materialsPerSqFt: { low: 12.00, mid: 18.00, high: 26.00 }, laborPerSqFt: { low: 8.00, high: 14.00 }, notes: "Per linear foot of fence" },
    "vinyl-white":                { materialsPerSqFt: { low: 18.00, mid: 26.00, high: 38.00 }, laborPerSqFt: { low: 10.00, high: 16.00 } },
    "metal-black":                { materialsPerSqFt: { low: 22.00, mid: 32.00, high: 48.00 }, laborPerSqFt: { low: 10.00, high: 18.00 } },
    "chain-link":                 { materialsPerSqFt: { low: 6.00, mid: 10.00, high: 16.00 }, laborPerSqFt: { low: 5.00, high: 10.00 } },
  },
  walkway: {
    "pavers":                     { materialsPerSqFt: { low: 10.00, mid: 15.00, high: 22.00 }, laborPerSqFt: { low: 6.00, high: 12.00 } },
    "flagstone":                  { materialsPerSqFt: { low: 14.00, mid: 22.00, high: 32.00 }, laborPerSqFt: { low: 8.00, high: 14.00 } },
    "concrete":                   { materialsPerSqFt: { low: 4.00, mid: 6.50, high: 10.00 }, laborPerSqFt: { low: 3.00, high: 6.00 } },
    "gravel":                     { materialsPerSqFt: { low: 1.50, mid: 2.50, high: 4.00 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
  },
  shutters: {
    "vinyl-black":                { materialsPerSqFt: { low: 60.00, mid: 90.00, high: 130.00 }, laborPerSqFt: { low: 15.00, high: 30.00 }, notes: "Per pair installed" },
    "wood-natural":               { materialsPerSqFt: { low: 120.00, mid: 180.00, high: 280.00 }, laborPerSqFt: { low: 20.00, high: 40.00 } },
    "raised-panel-white":         { materialsPerSqFt: { low: 80.00, mid: 120.00, high: 180.00 }, laborPerSqFt: { low: 15.00, high: 30.00 } },
    "louvered-bronze":            { materialsPerSqFt: { low: 90.00, mid: 140.00, high: 210.00 }, laborPerSqFt: { low: 18.00, high: 35.00 } },
  },

  // ─── Backyard / outdoor ───────────────────────────────────────────────
  pool: {
    "in-ground-concrete":         { materialsPerSqFt: { low: 50.00, mid: 80.00, high: 120.00 }, laborPerSqFt: { low: 30.00, high: 60.00 }, notes: "New gunite/concrete build; per sq-ft of pool surface" },
    "fiberglass-blue":            { materialsPerSqFt: { low: 35.00, mid: 55.00, high: 85.00 }, laborPerSqFt: { low: 20.00, high: 40.00 }, notes: "Prefab fiberglass shell" },
    "vinyl-liner":                { materialsPerSqFt: { low: 25.00, mid: 40.00, high: 60.00 }, laborPerSqFt: { low: 15.00, high: 30.00 } },
    "plunge-dark":                { materialsPerSqFt: { low: 60.00, mid: 100.00, high: 150.00 }, laborPerSqFt: { low: 35.00, high: 65.00 }, notes: "Small footprint, premium finish" },
  },
  patio: {
    "stamped-concrete-grey":      { materialsPerSqFt: { low: 8.00, mid: 12.00, high: 18.00 }, laborPerSqFt: { low: 4.00, high: 7.00 } },
    "pavers-warm":                { materialsPerSqFt: { low: 10.00, mid: 15.00, high: 22.00 }, laborPerSqFt: { low: 6.00, high: 12.00 } },
    "flagstone-natural":          { materialsPerSqFt: { low: 14.00, mid: 22.00, high: 32.00 }, laborPerSqFt: { low: 8.00, high: 14.00 } },
    "porcelain-tile-large":       { materialsPerSqFt: { low: 16.00, mid: 24.00, high: 35.00 }, laborPerSqFt: { low: 8.00, high: 14.00 } },
  },
  deck: {
    "composite-grey":             { materialsPerSqFt: { low: 12.00, mid: 18.00, high: 26.00 }, laborPerSqFt: { low: 10.00, high: 18.00 }, notes: "Trex/TimberTech class composite" },
    "pressure-treated-natural":   { materialsPerSqFt: { low: 4.00, mid: 6.50, high: 10.00 }, laborPerSqFt: { low: 8.00, high: 14.00 } },
    "ipe-hardwood":               { materialsPerSqFt: { low: 18.00, mid: 28.00, high: 42.00 }, laborPerSqFt: { low: 12.00, high: 22.00 } },
    "painted-grey":               { materialsPerSqFt: { low: 5.00, mid: 8.00, high: 12.00 }, laborPerSqFt: { low: 8.00, high: 14.00 }, notes: "Pressure-treated base with paint finish" },
  },
  landscaping: {
    "manicured-lawn":             { materialsPerSqFt: { low: 0.50, mid: 0.85, high: 1.50 }, laborPerSqFt: { low: 0.50, high: 1.50 }, notes: "Sod + topsoil prep" },
    "mulch-beds-shrubs":          { materialsPerSqFt: { low: 2.00, mid: 4.00, high: 7.00 }, laborPerSqFt: { low: 2.00, high: 4.50 } },
    "xeriscape-gravel":           { materialsPerSqFt: { low: 1.00, mid: 2.00, high: 4.00 }, laborPerSqFt: { low: 1.50, high: 3.50 } },
    "river-rock":                 { materialsPerSqFt: { low: 1.50, mid: 3.00, high: 5.00 }, laborPerSqFt: { low: 1.50, high: 3.50 } },
  },
  pergola: {
    "cedar-natural":              { materialsPerSqFt: { low: 25.00, mid: 40.00, high: 60.00 }, laborPerSqFt: { low: 15.00, high: 28.00 }, notes: "Per sq-ft of covered area" },
    "white-painted":              { materialsPerSqFt: { low: 28.00, mid: 45.00, high: 68.00 }, laborPerSqFt: { low: 15.00, high: 28.00 } },
    "black-aluminum-modern":      { materialsPerSqFt: { low: 40.00, mid: 65.00, high: 100.00 }, laborPerSqFt: { low: 18.00, high: 32.00 } },
    "stained-walnut":             { materialsPerSqFt: { low: 35.00, mid: 55.00, high: 85.00 }, laborPerSqFt: { low: 18.00, high: 32.00 } },
  },

  // ─── Interior ─────────────────────────────────────────────────────────
  flooring: {
    "oak-hardwood":               { materialsPerSqFt: { low: 6.00, mid: 9.00, high: 14.00 }, laborPerSqFt: { low: 4.00, high: 8.00 } },
    "walnut-hardwood":            { materialsPerSqFt: { low: 9.00, mid: 14.00, high: 22.00 }, laborPerSqFt: { low: 4.00, high: 8.00 } },
    "lvp-grey":                   { materialsPerSqFt: { low: 2.00, mid: 3.50, high: 5.50 }, laborPerSqFt: { low: 2.00, high: 4.00 }, notes: "Luxury vinyl plank" },
    "porcelain-tile":             { materialsPerSqFt: { low: 4.00, mid: 7.00, high: 11.00 }, laborPerSqFt: { low: 4.00, high: 9.00 } },
    "polished-concrete":          { materialsPerSqFt: { low: 4.00, mid: 7.00, high: 11.00 }, laborPerSqFt: { low: 3.00, high: 6.00 }, notes: "Polishing existing slab" },
  },
  carpet: {
    "plush-beige":                { materialsPerSqFt: { low: 2.00, mid: 3.50, high: 5.50 }, laborPerSqFt: { low: 1.00, high: 2.50 }, notes: "Includes pad" },
    "berber-grey":                { materialsPerSqFt: { low: 2.50, mid: 4.00, high: 6.00 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
    "frieze-cream":               { materialsPerSqFt: { low: 2.50, mid: 4.00, high: 6.00 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
    "patterned-geometric":        { materialsPerSqFt: { low: 4.00, mid: 6.50, high: 10.00 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
  },
  "interior-walls": {
    "soft-white":                 { materialsPerSqFt: { low: 0.40, mid: 0.65, high: 1.00 }, laborPerSqFt: { low: 1.00, high: 2.50 }, notes: "Includes prep + 2 coats" },
    "warm-greige":                { materialsPerSqFt: { low: 0.45, mid: 0.70, high: 1.05 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
    "deep-charcoal":              { materialsPerSqFt: { low: 0.55, mid: 0.85, high: 1.25 }, laborPerSqFt: { low: 1.20, high: 2.80 } },
    "sage-green":                 { materialsPerSqFt: { low: 0.50, mid: 0.75, high: 1.15 }, laborPerSqFt: { low: 1.00, high: 2.50 } },
  },
  stairs: {
    "oak-natural":                { materialsPerSqFt: { low: 80.00, mid: 130.00, high: 200.00 }, laborPerSqFt: { low: 30.00, high: 60.00 }, notes: "Per tread; expect $1,500–$4,000 for typical 13-step run" },
    "walnut-stained":             { materialsPerSqFt: { low: 110.00, mid: 180.00, high: 280.00 }, laborPerSqFt: { low: 30.00, high: 60.00 } },
    "painted-white":              { materialsPerSqFt: { low: 50.00, mid: 80.00, high: 120.00 }, laborPerSqFt: { low: 20.00, high: 45.00 } },
    "carpet-runner":              { materialsPerSqFt: { low: 30.00, mid: 50.00, high: 80.00 }, laborPerSqFt: { low: 15.00, high: 35.00 } },
  },
  "kitchen-cabinets": {
    "shaker-white":               { materialsPerSqFt: { low: 150.00, mid: 250.00, high: 400.00 }, laborPerSqFt: { low: 30.00, high: 60.00 }, notes: "Per linear foot of cabinetry" },
    "dark-walnut-flat":           { materialsPerSqFt: { low: 250.00, mid: 400.00, high: 650.00 }, laborPerSqFt: { low: 35.00, high: 70.00 } },
    "two-tone-navy-white":        { materialsPerSqFt: { low: 200.00, mid: 320.00, high: 500.00 }, laborPerSqFt: { low: 35.00, high: 70.00 } },
    "modern-flat-white":          { materialsPerSqFt: { low: 180.00, mid: 280.00, high: 450.00 }, laborPerSqFt: { low: 30.00, high: 60.00 } },
  },
  "kitchen-countertops": {
    "white-quartz":               { materialsPerSqFt: { low: 50.00, mid: 80.00, high: 120.00 }, laborPerSqFt: { low: 15.00, high: 30.00 }, notes: "Includes fabrication + install" },
    "calacatta-marble":           { materialsPerSqFt: { low: 80.00, mid: 140.00, high: 220.00 }, laborPerSqFt: { low: 20.00, high: 40.00 } },
    "black-granite":              { materialsPerSqFt: { low: 45.00, mid: 70.00, high: 110.00 }, laborPerSqFt: { low: 15.00, high: 30.00 } },
    "butcher-block":              { materialsPerSqFt: { low: 35.00, mid: 60.00, high: 100.00 }, laborPerSqFt: { low: 12.00, high: 25.00 } },
  },
};
