import { buildPrompt, type FrameInputs } from "./frame";

export function buildDrivewayPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the main driveway — the paved vehicle path that runs from the garage or house out to the public street or sidewalk.
- Do NOT modify walkways, footpaths, sidewalks, public roads, patios, pool decks, garden paths, stepping stones, or any other paved surface that is not the primary driveway, even when the materials look similar or directly abut the driveway.
- Do NOT modify the lawn, garden beds, planters, retaining walls, curbs, or the road itself.
- Do NOT modify the house, garage, walls, doors, windows, or roof.`;

  const structureNote = `- Preserve the EXACT original driveway outline and footprint. Do not extend, shrink, reshape, or reroute the paved area.
- The boundary between the driveway and the surrounding lawn / sidewalk / patio must stay in the exact same place as in the original.`;

  const specialHandling = `For a driveway: PRESERVE cars, trucks, motorcycles, bicycles, garbage cans, basketball hoops, and any other objects parked or sitting on the driveway. They must appear in the result exactly as they do in the original photo — same position, same orientation, same lighting. Paint the new material around and underneath their visible footprint, but the objects themselves stay unchanged.`;

  const coverageNote = `- Cover the full continuous surface from where the driveway meets the house or garage all the way to where it meets the public street or sidewalk, including any sections crossed by shadows, pavement markings, or transitions.
- Do NOT bleed the new material onto adjacent walkways, patios, or sidewalks even when they sit directly next to the driveway.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    specialHandling,
    coverageNote,
  });
}
