// Per-category prompt registry. Bespoke categories (the original 5) have
// dedicated builders with hand-tuned scope rules in their own files. All
// other built-in categories share the generic scoped builder driven by
// `category.scope` metadata in shared/categories/index.ts.

import type { CategoryId } from "../categories";
import { buildRoofPrompt } from "./roof";
import { buildDrivewayPrompt } from "./driveway";
import { buildFrontDoorPrompt } from "./front-door";
import { buildGarageDoorPrompt } from "./garage-door";
import { buildWindowsPrompt } from "./windows";
import { buildScopedPromptFor } from "./scoped";

export type PromptInputs = {
  categoryLabel: string;
  promptHint: string;
  width: number;
  height: number;
};

export type PromptBuilder = (i: PromptInputs) => string;

export const BUILT_IN_PROMPTS: Record<CategoryId, PromptBuilder> = {
  // Bespoke (original 5):
  roof: buildRoofPrompt,
  driveway: buildDrivewayPrompt,
  "front-door": buildFrontDoorPrompt,
  "garage-door": buildGarageDoorPrompt,
  windows: buildWindowsPrompt,

  // Generic scoped builders for new categories:
  siding: buildScopedPromptFor("siding"),
  "exterior-paint": buildScopedPromptFor("exterior-paint"),
  fence: buildScopedPromptFor("fence"),
  walkway: buildScopedPromptFor("walkway"),
  shutters: buildScopedPromptFor("shutters"),
  pool: buildScopedPromptFor("pool"),
  patio: buildScopedPromptFor("patio"),
  deck: buildScopedPromptFor("deck"),
  landscaping: buildScopedPromptFor("landscaping"),
  pergola: buildScopedPromptFor("pergola"),
  flooring: buildScopedPromptFor("flooring"),
  carpet: buildScopedPromptFor("carpet"),
  "interior-walls": buildScopedPromptFor("interior-walls"),
  stairs: buildScopedPromptFor("stairs"),
  "kitchen-cabinets": buildScopedPromptFor("kitchen-cabinets"),
  "kitchen-countertops": buildScopedPromptFor("kitchen-countertops"),
};

export { buildCustomCategoryPrompt } from "./custom-category";
export type { CustomCategoryInputs } from "./custom-category";
export { buildFreeformPrompt } from "./freeform";
export type { FreeformInputs } from "./freeform";
