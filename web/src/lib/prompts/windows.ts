import { buildPrompt, type FrameInputs } from "./frame";

export function buildWindowsPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the windows on the house facade — the openings whose primary purpose is to let light in, not to walk through.
- Do NOT modify the front door, the garage door, screen/storm doors, or any door that has glass in it.
- Do NOT modify sidelight panels flanking a door, transom windows above a door, or any glazing that is part of a door system.
- Do NOT modify the wall, siding, brick, stone, trim, shutters, or surrounding architectural details around the windows.
- Do NOT modify the roof, driveway, or landscaping.
- Apply the new window style consistently to every window on the house facade so the result reads as a coordinated set.
- Do NOT add anything to the windows that was not in the original: no new shutters, no new window boxes or planters, no new flower pots on sills, no new curtains, blinds, or interior fixtures visible through the glass, no decals, no decorations. The interior visible through each window must match the original photo exactly.
- Do NOT add reflections, glare, condensation, dirt, or weathering effects to the new glazing.`;

  const structureNote = `- Preserve the EXACT original window outlines, positions, sash counts, and frame thicknesses for each window.
- Do not relocate, resize, add, or remove any window. Mullions, muntins, and grilles follow the pattern shown in the reference image but stay within each window's existing outline.`;

  const coverageNote = `- Cover every window pane and frame on the facade with the new style; do not leave a mix of old and new windows.
- Do NOT extend new framing or glass past the original window opening into surrounding wall material.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    coverageNote,
  });
}
