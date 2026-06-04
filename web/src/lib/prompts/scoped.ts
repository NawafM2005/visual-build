// Single prompt builder shared by every non-bespoke category. Reads the
// category's `scope` metadata to fill in target/preserve/structure/coverage
// slots, then composes either the exterior frame or the interior frame
// depending on `scope.kind`.

import { CATEGORIES, type CategoryId, type CategoryScope } from "../categories";
import { buildPrompt, type FrameInputs } from "./frame";
import { buildInteriorPrompt } from "./frame-interior";

type Inputs = Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">;

function defaultStructureNote(target: string): string {
  return `- Preserve the EXACT original outline, position, and footprint of ${target}. Do not extend, shrink, reshape, or relocate it.
- The boundary between ${target} and the surrounding scene must stay in the exact same place as in the original.`;
}

function defaultCoverageNote(target: string): string {
  return `- Cover the full extent of ${target} uniformly, edge to edge, including any shadowed or partially obscured sections.
- Do NOT bleed the new material onto adjacent surfaces.`;
}

function buildScopeRules(scope: CategoryScope): string {
  return `- Edit ONLY ${scope.targetDescription}. This is the single subject of the edit; nothing outside it changes.
- Do NOT modify ${scope.preserveHints}, even when those elements sit directly adjacent to the target or share visual characteristics with it.
- Do NOT add anything onto, near, or around the target that is not present in the original photo: no new objects, no new vegetation, no new furniture, no new decorations, no new signage, no new lighting fixtures, no new vehicles, no new people, no new pets. If it is not visible in the input, it MUST NOT appear in the output.
- Do NOT add weathering, aging, dirt, wear, or atmospheric effects unless the target material explicitly calls for them.`;
}

// Returns a PromptBuilder bound to a specific built-in category. Throws if
// the category is missing or has no `scope` (those use bespoke builders).
export function buildScopedPromptFor(categoryId: CategoryId) {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  if (!category) {
    throw new Error(`Unknown category ${categoryId}`);
  }
  if (!category.scope) {
    throw new Error(
      `Category ${categoryId} has no scope — should use a bespoke builder instead`,
    );
  }
  const scope = category.scope;
  const target = scope.targetDescription;

  return function buildScopedPrompt(i: Inputs): string {
    const inputs = {
      ...i,
      scopeRules: buildScopeRules(scope),
      structureNote: scope.structureNote ?? defaultStructureNote(target),
      coverageNote: scope.coverageNote ?? defaultCoverageNote(target),
      specialHandling: scope.specialHandling,
    };
    return scope.kind === "interior"
      ? buildInteriorPrompt(inputs)
      : buildPrompt(inputs);
  };
}
