import { buildPrompt, type FrameInputs } from "./frame";

export function buildFrontDoorPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the primary front-entry door panel itself — the single door a person walks through to enter the house.
- Do NOT modify the garage door, side doors, storm doors, screen doors, secondary entry doors, basement doors, or any other door visible in the photo.
- Do NOT modify sidelight panels (the narrow glass panes flanking the door), transom windows above the door, or any windows on the rest of the house.
- Do NOT modify the door frame, jamb, threshold, doorstep, surrounding trim, light fixtures, doorbell, address numbers, or wall surface around the door.
- The handle, lockset, hinges, kickplate, and any other hardware should be repositioned naturally on the new door but never moved relative to the door's outline.
- Do NOT add any door accessory that is not in the original: no wreaths, no door knockers, no decorative signs, no plaques, no holiday decorations, no welcome mats, no flower pots beside the door, no porch furniture, no umbrella stands. If the original door is bare, the new door is bare.
- Do NOT add weathering, scuffs, scratches, dirt, or aging effects to the new door surface.`;

  const structureNote = `- Preserve the EXACT original door outline, position, height, and width. Do not enlarge, shrink, or reshape the door panel.
- The door's location within the doorway and its alignment with the surrounding trim must stay identical to the original.`;

  const coverageNote = `- Cover the entire front door panel uniformly, edge to edge, including any shadowed areas or sections behind glass storm doors.
- Do NOT bleed onto sidelights, transoms, surrounding trim, or the doorway frame.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    coverageNote,
  });
}
