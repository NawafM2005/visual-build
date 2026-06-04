import { buildPrompt, type FrameInputs } from "./frame";

export function buildGarageDoorPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the garage door panel(s) — the wide overhead doors covering the garage opening(s).
- Do NOT modify the front door of the house, side doors, or any other entry door.
- Do NOT modify windows on the house facade, including any small windows that sit above or beside the garage opening but are not embedded in the garage door itself.
- Do NOT modify the surrounding garage trim, jamb, header, soffit, light fixtures, address numbers, or wall surface.
- Do NOT modify the driveway, walkway, lawn, or roof.
- If two garage doors are visible, apply the new material identically to both.
- Do NOT add any garage door accessory that is not in the original: no wreaths, no decorative signs, no sports decals, no nameplates, no exterior keypad housings, no flagpole brackets. If the original door is bare, the new door is bare.
- Do NOT add weathering, dents, rust, scuffs, or aging effects to the new door surface.`;

  const structureNote = `- Preserve the EXACT original garage door outline, position, height, width, and panel rail layout. Do not enlarge, shrink, or reshape the door.
- The garage opening itself, the trim around it, and the door's alignment within that opening must stay identical to the original.`;

  const coverageNote = `- Cover every panel of the garage door from top rail to bottom rail, side to side, including any shadowed lower sections.
- Window cutouts within the garage door (if any) follow the new material's window pattern shown in the reference image; do NOT add windows that the reference does not show, and do NOT remove windows that the original door has unless the reference replaces them.
- Do NOT bleed onto trim, soffits, or the surrounding wall.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    coverageNote,
  });
}
