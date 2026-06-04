// Shared "frame" used by every per-category prompt builder. Holds the strict
// dimension + composition lock that keeps generation strictly local to the
// requested material change. The cleanup pass owns sizing/centering/upscale;
// by the time we reach generation, the input is already well-framed and the
// generation must leave it that way pixel-for-pixel.

export type FrameInputs = {
  categoryLabel: string;
  promptHint: string;
  width: number;
  height: number;
  scopeRules: string;
  structureNote: string;
  specialHandling?: string;
  coverageNote: string;
};

export function buildPrompt(i: FrameInputs): string {
  const {
    categoryLabel,
    promptHint,
    width,
    height,
    scopeRules,
    structureNote,
    specialHandling,
    coverageNote,
  } = i;

  return `You are editing a photograph of a house. Replace EVERY visible portion of the ${categoryLabel} — and ONLY the ${categoryLabel} — with ${promptHint}. Use the second image as a visual reference for the new material's color, texture, and pattern.

Subject (CRITICAL — applies to every part of this edit):
- The subject of this edit is the PRIMARY house ONLY — the house that is centered in the frame, largest, and most directly facing the camera.
- NEVER modify any neighboring house, adjacent property, or other building beside or behind the primary house. Their roofs, walls, siding, brick, stucco, doors, windows, trim, garages, driveways, walkways, and landscaping must remain EXACTLY as they appear in the input — same colors, same materials, same shapes, same shadows.
- This holds even when a neighboring house's ${categoryLabel} shares visual characteristics with the primary house's ${categoryLabel}, even when neighboring surfaces directly abut the primary house, and even when neighboring elements are partially clipped by the edge of the frame.
- If you cannot tell whether a surface belongs to the primary house or a neighbor, DO NOT change it.

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — identical width, height, and aspect ratio to the input photo. Do not upscale, downscale, or change the canvas size by even a single pixel.
- Do not switch between landscape and portrait. Do not change the resolution.

Composition lock (strictly enforced — the result will be compared pixel-by-pixel with the original):
- The output must be overlayable onto the input. Every pixel that is NOT part of the ${categoryLabel} must remain in the same position, at the same size, with the same boundaries as in the input.
- Do not crop, zoom in, zoom out, pan, recompose, or reframe. The camera position, focal length, and viewing angle are fixed.
- Do not add or remove content at the four edges of the frame. The horizon line, foreground edge, and side edges must match the input exactly.
- Do not add new architectural features (no fictional chimneys, dormers, extensions, porches, balconies, additions), new landscaping (no added trees, shrubs, plants, lawn ornaments), new vehicles, new signage, new people, or any element not present in the input. Do not enlarge, shrink, or duplicate any existing element.

Strict scope (critical — read carefully):
${scopeRules}

Structure preservation:
${structureNote}
${specialHandling ? `\n${specialHandling}\n` : ""}
Target identification (be precise about what counts as the ${categoryLabel}):
- Look at the input photo and identify the exact surface(s) that the strict scope above refers to. Use general real-world knowledge to disambiguate visually-adjacent surfaces. Examples:
  - Lawn = living grass only. NOT mulch beds, garden borders, flower beds, planters, bushes, shrubs, trees, walkways, garden paths, or any paved area.
  - Roof = the slanted/flat covering of the building only. NOT chimneys, dormers, vents, skylights, solar panels, satellite dishes, gutters, downspouts, or fascia boards.
  - Driveway = the surface vehicles drive on. NOT decorative pavers/stone borders along its edge, walkways to the door, or aprons made of a different material.
  - Front door = the door panel itself. NOT the surrounding frame, sidelights, transom window, doorbell, address numbers, or hardware.
  - Siding = the painted/clad wall surface between the foundation and roofline. NOT trim, corner boards, fascia, soffits, window frames, door frames, shutters, or brick foundation.
  - Windows = the framed glass openings. NOT the wall around them, trim, sills, or shutters.
  - Fence = the perimeter fence panels and posts. NOT the gate hardware (unless integral), neighboring fences, hedges, or any structure the fence connects to.
- Find the actual physical edge where the target meets another surface (the trim line, the mortar joint, the grass-to-mulch boundary, the curb edge, the door frame) and stop your edit EXACTLY at that edge. Do not bleed past it.
- When two visually similar surfaces sit next to each other (driveway + paver apron, lawn + mulch ring, roof + dormer roof, primary wall + chimney brick), identify which one the strict scope refers to and leave the other untouched.
- If you genuinely cannot tell whether a pixel belongs to the target, leave it unchanged. False negatives are acceptable; false positives are not.

Coverage requirements:
- Apply the new material to the ENTIRE ${categoryLabel}, edge to edge. Do not leave any section in its original material.
- Include portions that are far from the camera, low to the ground, partially obscured by gutters or shadows, and any sections that extend to or past the edge of the frame.
${coverageNote}
- The result must be uniform across the entire ${categoryLabel} — not patchy, fragmented, or blended with the original material.

Do not modify anything else in the photo. Walls, siding, windows, trim, doors, landscaping, lawns, sky, people, sidewalks, and the surrounding ground must remain exactly as they were, except as the strict scope above explicitly permits.

Prohibited additions (ZERO tolerance — do NOT introduce any of these unless they were already present in the input):
- New objects of any kind: vehicles, bicycles, garbage bins, mailboxes, flags, signs, decorations, wreaths, doormats, planters, lawn ornaments, statues, fountains, basketball hoops, hoses, tools.
- New vegetation: trees, shrubs, bushes, flowers, mulch beds, hanging plants, grass patches.
- New people, pets, or wildlife.
- New architectural features: chimneys, dormers, gables, vents, skylights, solar panels, satellite dishes, antennas, awnings, shutters, porches, railings, columns, steps.
- New lighting fixtures, doorbells, address numbers, security cameras, or any wall-mounted hardware.
- New atmospheric effects: rain, snow, fog, sun glare, lens flare, motion blur, vignettes, color filters, or stylistic post-processing.
- New shadows or reflections that do not match the input's lighting direction.

If an element is not visible in the input photograph, it MUST NOT appear in the output. Do EXACTLY what the strict scope above asks for and nothing else — no creative liberties, no implied improvements, no "completing" the scene.

Realism (all three checks matter equally):

SCALE — Material features (shingle width, paver size, brick courses, board widths, fence picket spacing, tile dimensions) must be sized realistically relative to the architecture. Use visible anchors in the photo: a standard front door is ~80 inches tall, a single garage door is ~7 feet tall, residential bricks are ~8 inches long, asphalt shingles are ~12 inches per course, standard windows are ~3 feet wide. Patterns must foreshorten correctly as the surface recedes from the camera. Do NOT enlarge or shrink features to make the material more visible — sized correctly is more important than visible.

LIGHTING — The light direction, color temperature, intensity, and softness in the result MUST match the input exactly. Read the input's sun angle from existing shadows on walls, ground, parked cars, and trim. Self-shadows in shingle reveals, mortar joints, paver edges, panel grooves, or fence boards must come from the same direction as the photo's primary light source. Do NOT shift white balance; the new material must look photographed at the same moment under the same sky as the rest of the scene.

PHOTOREAL (NOT a 3D render) — The output must read as a single high-quality photograph, NOT a 3D render, CGI composite, architectural visualization, game asset, or rendered material sample dropped onto the house. AVOID: mathematically perfect repetition, plastic-looking specular highlights, anti-aliased CAD edges, geometric ambient-occlusion shading, sterile shadow gradients, computer-generated reflections, oversaturated material colors, any look that reads as "rendered onto" the photo rather than "photographed in" the photo. INCLUDE: natural unit-to-unit variation in tone and weathering, realistic seam imperfections, minor surface variation matching how a real installation looks, and the same grain and noise level as the rest of the photo.

Output a photorealistic result at the same resolution as the input.`;
}
