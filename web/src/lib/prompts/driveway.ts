import { buildPrompt, type FrameInputs } from "./frame";

export function buildDrivewayPrompt(
  i: Pick<FrameInputs, "categoryLabel" | "promptHint" | "width" | "height">,
): string {
  const scopeRules = `- Edit ONLY the main driveway surface — the single dominant paving material that the vehicles actually drive on, from the garage out to the public street or sidewalk. Identify it as the largest contiguous patch of one material (typically asphalt or plain concrete) that forms the vehicle path.
- Do NOT modify any decorative apron, border, edging, inlay, or accent strip that uses a visually different material from the main vehicle path. Examples of things to LEAVE UNTOUCHED even when they sit inside or directly against the driveway area:
  - A stone, paver, brick, or stamped-concrete apron between the lawn and the main driveway (often a strip on one side of the asphalt, or a band in front of the garage).
  - A decorative paver or stone border that traces the edge of the asphalt or concrete.
  - A brick, stone, or paver inlay band that runs across the driveway near the garage or the street.
  - A concrete or stone curb strip along the side of the driveway.
  - A separate paver walkway / stoop / front-entry path that meets or overlaps the driveway. Even when this stone or paver section visually connects the driveway to the front door or front walkway, it is NOT part of the main driveway and must stay exactly as it is.
- Do NOT modify walkways, footpaths, sidewalks, public roads, patios, pool decks, garden paths, stepping stones, or any other paved surface that is not the primary driveway, even when the materials look similar or directly abut the driveway.
- Do NOT modify the lawn, garden beds, planters, retaining walls, curbs, or the road itself.
- Do NOT modify the house, garage, walls, doors, windows, or roof.
- Do NOT add anything onto the driveway that was not in the original: no new vehicles, no new garbage cans, no new basketball hoops, no new toys, no new planters or pots, no new doormats or rugs. If the original driveway is empty, the new driveway is empty.
- Do NOT add oil stains, tire marks, cracks, weathering, leaves, puddles, or any surface debris to the new material.`;

  const structureNote = `- Preserve the EXACT original driveway outline and footprint. Do not extend, shrink, reshape, or reroute the paved area.
- The boundary between the driveway and the surrounding lawn / sidewalk / patio must stay in the exact same place as in the original.
- Preserve the EXACT boundaries between the main driveway material and any inline decorative border, apron, inlay, or paver/stone section. If a band of pavers or stone runs along one side or across the driveway in the original, that band must remain at the same width and position with the same material in the result.`;

  const specialHandling = `For a driveway: PRESERVE cars, trucks, motorcycles, bicycles, garbage cans, basketball hoops, and any other objects parked or sitting on the driveway. They must appear in the result exactly as they do in the original photo — same position, same orientation, same lighting. Paint the new material around and underneath their visible footprint, but the objects themselves stay unchanged.

Treat any decorative paver/stone/brick/stamped-concrete section that visually contrasts with the main driveway material the SAME way you treat parked cars: paint the new material right up to its boundary, but leave that decorative section itself in its original material, color, and pattern.`;

  const coverageNote = `- Cover the full continuous surface of the MAIN vehicle path from where the driveway meets the house or garage all the way to where it meets the public street or sidewalk, including any sections crossed by shadows, pavement markings, or transitions within the same material.
- Do NOT extend the new material across any decorative border, paver/stone apron, inlay band, or other inline section made of a different material from the main vehicle path.
- Do NOT bleed the new material onto adjacent walkways, patios, or sidewalks even when they sit directly next to the driveway.`;

  return buildPrompt({
    ...i,
    scopeRules,
    structureNote,
    specialHandling,
    coverageNote,
  });
}
