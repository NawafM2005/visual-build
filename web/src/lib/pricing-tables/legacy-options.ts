// Map of pre-v6 option IDs (the original built-in set for roof / driveway /
// front-door / garage-door / windows) to their closest equivalent in the
// current v6 option set. Past generations in the DB still carry the old IDs
// — without this map the estimator would 400 on every historical generation.
//
// Each mapping is the nearest-cousin of the deprecated material so the
// pricing range comes out roughly right. Refresh whenever Stage 7 ever
// changes again.

import type { CategoryId } from "@/lib/categories";

export const LEGACY_OPTION_ID_MAP: Partial<
  Record<CategoryId, Record<string, string>>
> = {
  roof: {
    "asphalt-black":   "charcoal-architectural",
    "asphalt-brown":   "weathered-wood-asphalt",
    "asphalt-grey":    "slate-grey-architectural",
    "metal-black":     "standing-seam-black",
    "metal-red":       "terracotta-clay-tile",
  },
  driveway: {
    "asphalt":          "smooth-asphalt",
    "brick-pavers":     "herringbone-clay-brick",
    "concrete":         "exposed-aggregate-concrete",
    "stamped-concrete": "slate-stamped-concrete",
    "stone-pavers":     "charcoal-concrete-pavers",
  },
  "front-door": {
    "classic-white": "white-craftsman",
    "modern-black":  "matte-black-modern",
    "natural-wood":  "walnut-stained-vertical-lite",
    "navy-blue":     "forest-green-six-panel",
    "red":           "charcoal-flush-modern",
  },
  "garage-door": {
    "carriage-wood":     "walnut-carriage",
    "glass-modern":      "frosted-glass-aluminum",
    "modern-black":      "matte-black-long-panel",
    "modern-white":      "white-carriage-windowed",
    "traditional-white": "white-carriage-windowed",
  },
  windows: {
    "black-frames":  "black-slim-modern",
    "black-grid":    "black-colonial-grid",
    "brown-frames":  "bronze-warm-modern",
    "white-frames":  "white-casement",
    "white-grid":    "white-double-hung-grid",
  },
};

export function resolveOptionId(
  categoryId: CategoryId,
  optionId: string,
): string {
  return LEGACY_OPTION_ID_MAP[categoryId]?.[optionId] ?? optionId;
}
