// Per-category prompt registry. Each built-in category has its own builder
// that composes the shared "frame" (dimension lock, composition rules,
// photoreal closing) with category-specific scope rules — what to edit,
// what NOT to edit, structure preservation, and coverage detail.

import type { CategoryId } from "../categories";
import { buildRoofPrompt } from "./roof";
import { buildDrivewayPrompt } from "./driveway";
import { buildFrontDoorPrompt } from "./front-door";
import { buildGarageDoorPrompt } from "./garage-door";
import { buildWindowsPrompt } from "./windows";

export type PromptInputs = {
  categoryLabel: string;
  promptHint: string;
  width: number;
  height: number;
};

export type PromptBuilder = (i: PromptInputs) => string;

export const BUILT_IN_PROMPTS: Record<CategoryId, PromptBuilder> = {
  roof: buildRoofPrompt,
  driveway: buildDrivewayPrompt,
  "front-door": buildFrontDoorPrompt,
  "garage-door": buildGarageDoorPrompt,
  windows: buildWindowsPrompt,
};

export { buildCustomCategoryPrompt } from "./custom-category";
export type { CustomCategoryInputs } from "./custom-category";
export { buildFreeformPrompt } from "./freeform";
export type { FreeformInputs } from "./freeform";
