// Generic builder for business-defined custom categories. Used when the
// generation request carries a `customCategoryPrompt` instead of a built-in
// CategoryId. The business's `target_description` and `preserve_hints` come
// from the custom_categories table (Stage 23).

import { buildPrompt, type FrameInputs } from "./frame";

export type CustomCategoryInputs = Pick<
  FrameInputs,
  "categoryLabel" | "promptHint" | "width" | "height"
> & {
  targetDescription: string; // e.g. "the perimeter fence around the yard"
  preserveHints: string;     // e.g. "the house, lawn, sky, neighbors, vehicles"
};

export function buildCustomCategoryPrompt(i: CustomCategoryInputs): string {
  const target = i.targetDescription.trim();
  const preserve = i.preserveHints.trim();

  const scopeRules = `- Edit ONLY ${target}. This is the single subject of the edit; nothing outside it changes.
- Do NOT modify ${preserve}, even when those elements sit directly adjacent to the target or share visual characteristics with it.
- Do NOT modify the rest of the photo (walls, siding, doors, windows, roof, sky, ground) unless it is part of the target described above.
- Do NOT add anything onto, near, or around ${target} that is not present in the original photo: no new objects, no new vegetation, no new furniture, no new decorations, no new signage, no new lighting fixtures, no new vehicles, no new people, no new pets. If it is not visible in the input, it MUST NOT appear in the output.
- Do NOT add weathering, aging, dirt, wear, or atmospheric effects to the new material unless ${target} explicitly calls for them.`;

  const structureNote = `- Preserve the EXACT original outline, position, and footprint of ${target}. Do not extend, shrink, or reshape it.
- The boundary between ${target} and the surrounding scene must stay in the exact same place as in the original.`;

  const coverageNote = `- Cover the full extent of ${target} uniformly, edge to edge, including any shadowed or partially obscured sections.
- Do NOT bleed the new material onto adjacent surfaces.`;

  return buildPrompt({
    categoryLabel: i.categoryLabel,
    promptHint: i.promptHint,
    width: i.width,
    height: i.height,
    scopeRules,
    structureNote,
    coverageNote,
  });
}
