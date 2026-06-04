import { buildPrompt, type FrameInputs } from "./frame";

export function buildRoofPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the roof of the primary subject house — the main residential structure that is the focus of the photo.
- Do NOT modify the roofs of any neighboring houses, sheds, garages, detached structures, or background buildings, even when they are visible at the edges or in the distance.
- Do NOT alter chimneys, skylights, solar panels, satellite dishes, vents, gutters, fascia, or soffits — these stay in their original position, shape, and finish.
- Do NOT modify walls, siding, windows, doors, landscaping, lawns, or sky.
- Do NOT introduce any roof element that is not present in the original: no new chimneys, no new dormers, no new skylights, no new solar panels, no new satellite dishes, no new vents, no new ridge caps with different styling, no decorative finials, weathervanes, or cupolas. If the original roof does not have it, the new roof does not have it either.
- Do NOT add snow, leaves, debris, moss, weathering effects, or surface staining to the new roof material.`;

  const structureNote = `- Preserve the EXACT original roof shape and structure. Every plane, slope, ridge, dormer, valley, eave, gable, hip, and outline must stay in the same position, at the same angle, with the same silhouette as the original.
- DO NOT invent, add, remove, extend, or reshape any roof section, dormer, gable, or chimney. The new material is applied to the existing roof geometry only.`;

  const specialHandling = `For a roof, perform these steps in order — do not skip step 1:

STEP 1 — Clear obstacles. Before applying any new material, find every tree, branch, leaf cluster, vine, or other vegetation that overlaps, hangs over, or blocks any part of the roof in the original photo. REMOVE all of it from the roof area and reconstruct the original roof structure (planes, slopes, ridges, dormers, valleys, eaves, gables, chimneys) in its place, exactly where the obstructed roof would be, as if the vegetation were never there. Use the visible parts of the original roof to extrapolate the geometry of the obstructed parts. Distant trees and vegetation that do NOT overlap the roof in the original must remain untouched. Do not remove vegetation from any other part of the photo.

STEP 2 — Apply the new material. Only after step 1 has fully cleared the roof, replace EVERY visible portion of the now-unobstructed roof — and ONLY the roof — with ${i.promptHint}. The new material must cover the entire reconstructed roof edge to edge, with no patches of old material and no remaining vegetation overlay.`;

  const coverageNote = `- Cover every plane, slope, dormer, hip, and overhang on the subject house's roof.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    specialHandling,
    coverageNote,
  });
}
