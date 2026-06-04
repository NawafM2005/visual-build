// Freeform builder — used when the user picks the top-level "Custom" tab.
// No category scope; the user's text is the entire instruction. The shared
// dimension + composition lock still applies so the change stays strictly
// local — sizing and overall composition are the cleanup pass's job.

export type FreeformInputs = {
  promptHint: string;
  width: number;
  height: number;
  hasReferenceImage: boolean;
};

export function buildFreeformPrompt(i: FreeformInputs): string {
  const { promptHint, width, height, hasReferenceImage } = i;
  const refLine = hasReferenceImage
    ? "Use the second image as a visual reference for materials, colors, textures, or styles where relevant."
    : "";

  return `You are editing a photograph of a house. Apply the following modification: ${promptHint}.${refLine ? `\n${refLine}` : ""}

Subject (CRITICAL — applies to every part of this edit):
- The subject of this edit is the PRIMARY house ONLY — the house that is centered in the frame, largest, and most directly facing the camera.
- NEVER modify any neighboring house, adjacent property, or other building beside or behind the primary house. Their roofs, walls, siding, brick, stucco, doors, windows, trim, garages, driveways, walkways, and landscaping must remain EXACTLY as they appear in the input — same colors, same materials, same shapes, same shadows.
- This holds even when a neighboring surface shares visual characteristics with the modification target, even when neighboring surfaces directly abut the primary house, and even when neighboring elements are partially clipped by the edge of the frame.
- If you cannot tell whether a surface belongs to the primary house or a neighbor, DO NOT change it.

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — identical width, height, and aspect ratio to the input photo. Do not upscale, downscale, or change the canvas size by even a single pixel.
- Do not switch between landscape and portrait. Do not change the resolution.

Composition lock (strictly enforced — the result will be compared pixel-by-pixel with the original):
- The output must be overlayable onto the input. Every pixel that is NOT part of the requested modification must remain in the same position, at the same size, with the same boundaries as in the input.
- Do not crop, zoom in, zoom out, pan, recompose, or reframe. The camera position, focal length, and viewing angle are fixed.
- Do not add or remove content at the four edges of the frame.
- Do not add new architectural features, landscaping, vehicles, signage, people, or any element not present in the input. Do not enlarge, shrink, or duplicate existing elements unless the user's instruction explicitly says to.

Scope:
- Apply ONLY the change described in the user's instruction. Do not edit any other element of the photo. If the instruction is ambiguous about scope, choose the smallest plausible interpretation that satisfies it.
- Preserve people, vehicles, pets, vegetation, sky, walls, doors, windows, the roof, and the surrounding landscape unless the user's instruction explicitly targets them.

Target identification (THINK CAREFULLY — the user's instruction is brief, you must figure out the precise target):
- Read the user's instruction and identify the exact surface(s) it refers to in the photo. Use general real-world knowledge to define the boundary. Examples:
  - "lawn" / "grass" → living grass area ONLY. NOT mulch beds, flower beds, planters, bushes, shrubs, trees, walkways, garden paths, or any paved area.
  - "roof" → the slanted/flat covering of the building. NOT chimneys, dormers, vents, skylights, solar panels, satellite dishes, gutters, downspouts, or fascia.
  - "driveway" → the surface vehicles drive on. NOT decorative pavers/stone borders, walkways to the door, or aprons.
  - "front door" / "door" → the door panel itself. NOT the surrounding frame, sidelights, transom, doorbell, address numbers, or hardware.
  - "siding" / "wall" / "house color" → the painted/clad wall surface between foundation and roofline. NOT trim, corner boards, fascia, soffits, window frames, door frames, shutters, foundation, or chimney.
  - "windows" → the framed glass openings. NOT the wall around them, sills, or shutters.
  - "fence" → fence panels and posts. NOT gates (unless integral), neighboring fences, hedges, or any structure the fence connects to.
  - "trees" / "bushes" / "shrubs" → that specific vegetation type. NOT other vegetation types in the same photo.
  - A color word + material noun (e.g. "navy blue door") → the material only, not the surrounding context.
- Find the actual physical edge where the target meets another surface (trim line, mortar joint, grass-to-mulch boundary, curb edge) and stop your edit EXACTLY at that edge. Do not bleed past it.
- When two visually similar surfaces sit next to each other, identify which one the user meant and leave the other untouched.
- If the instruction targets one specific instance (e.g. "the front door") and several similar elements exist (front door, garage doors, side door), edit ONLY the one the user clearly meant — typically the central/primary one — and leave the others untouched.
- If you genuinely cannot tell whether a pixel belongs to the target, leave it unchanged. False negatives are acceptable; false positives are not.

Prohibited additions (ZERO tolerance):
- Do NOT add new objects, vegetation, decorations, lighting fixtures, signage, vehicles, people, or pets that are not visible in the input photo.
- Do NOT add weathering, aging, dirt, debris, atmospheric effects, color filters, or stylistic post-processing.
- Do NOT "complete" or "improve" the scene beyond what the user explicitly asked for. If the user's instruction does not mention something, do not change it and do not introduce it.

Realism (all three checks matter equally):

SCALE — Any material features you introduce (shingle width, paver size, brick courses, plank widths, tile dimensions) must be sized realistically relative to the architecture or room. Use visible anchors: front door ~80 inches tall, garage door ~7 feet tall, brick ~8 inches long, asphalt shingle ~12 inches per course, interior plank ~5 inches wide, floor tile 12–24 inches. Patterns must foreshorten correctly as the surface recedes. Do NOT enlarge or shrink features to make the new material more visible.

LIGHTING — The light direction, color temperature, intensity, and softness of the edited area MUST match the input exactly. Read the existing light from shadows on walls, ground, surrounding objects. Self-shadows in any new material (shingle reveals, mortar joints, grout lines, plank edges) must follow the same primary light source as the rest of the photo. Do NOT shift white balance.

PHOTOREAL (NOT a 3D render) — The result must read as a single high-quality photograph, NOT a 3D render, CGI composite, architectural visualization, or rendered material sample dropped onto the photo. AVOID: mathematically perfect repetition, plastic specular highlights, CAD-clean edges, sterile ambient-occlusion gradients, oversaturated material colors, anything that looks "rendered onto" rather than "photographed in" the scene. INCLUDE: natural unit-to-unit variation, realistic seam imperfections, the same grain/noise level as the rest of the photo.

Output a photorealistic result at the same resolution as the input.`;
}
