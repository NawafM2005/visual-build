// Interior counterpart to frame.ts — same dimension/composition lock and
// "do-nothing-else" reinforcement, but with rules suited to indoor photos
// (interior lighting, no sky/lawn, preserve furniture/decor).

export type InteriorFrameInputs = {
  categoryLabel: string;
  promptHint: string;
  width: number;
  height: number;
  scopeRules: string;
  structureNote: string;
  specialHandling?: string;
  coverageNote: string;
};

export function buildInteriorPrompt(i: InteriorFrameInputs): string {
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

  return `You are editing an interior photograph. Replace the targeted surface — and ONLY the targeted surface — with ${promptHint}. Use the second image as a visual reference for the new material's color, texture, and pattern.

Subject (CRITICAL — applies to every part of this edit):
- The subject of this edit is the room shown in the photo. Edit only the ${categoryLabel} of this room.
- Preserve EVERY other surface, object, and detail visible in the photo — furniture, rugs, fixtures, lighting, appliances, decor, art, plants, and any people or pets — exactly as they appear in the input.
- Lighting in the result must match the input photo's existing interior lighting sources (lamps, ceiling lights, daylight from windows). Do not invent new light sources or alter shadows beyond what is needed to make the new material read naturally.

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — identical width, height, and aspect ratio to the input photo. Do not upscale, downscale, or change the canvas size by even a single pixel.
- Do not switch between landscape and portrait. Do not change the resolution.

Composition lock (strictly enforced — the result will be compared pixel-by-pixel with the original):
- The output must be overlayable onto the input. Every pixel that is NOT part of the ${categoryLabel} must remain in the same position, at the same size, with the same boundaries as in the input.
- Do not crop, zoom in, zoom out, pan, recompose, or reframe. The camera position, focal length, and viewing angle are fixed.
- Do not add or remove content at the four edges of the frame. Walls, ceilings, doors, and windows visible at the edges of the frame must stay exactly where they are.
- Do not add new architectural features (no fictional moldings, beams, niches, columns), new furniture, new lighting fixtures, new decor, new appliances, or any element not present in the input. Do not enlarge, shrink, or duplicate any existing element.

Strict scope (critical — read carefully):
${scopeRules}

Structure preservation:
${structureNote}
${specialHandling ? `\n${specialHandling}\n` : ""}
Target identification (be precise about what counts as the ${categoryLabel}):
- Look at the input photo and identify the exact surface(s) the strict scope refers to. Use real-world knowledge to disambiguate visually-adjacent surfaces. Examples:
  - Flooring = the walking surface only. NOT rugs, mats, transitions to other rooms, stair treads, baseboards, or thresholds.
  - Carpet = the visible carpet surface only. NOT area rugs on top, the underlying floor at room edges, baseboards, or stair carpet.
  - Interior walls = vertical wall surfaces only. NOT ceiling, baseboards, crown molding, trim, door frames, window frames, fireplace surrounds, cabinets, or built-ins.
  - Stairs = treads and risers of the staircase. NOT the handrail, balusters, newel post, landings (unless they share material), surrounding floor, or runner rugs.
  - Kitchen cabinets = the cabinet boxes, doors, and drawer faces. NOT the countertop, backsplash, appliances, hardware, sink, hood, or surrounding wall.
  - Kitchen countertops = the horizontal counter surface only. NOT the cabinets below, backsplash above, sink, faucet, appliances on the counter, or objects sitting on it.
- Find the actual physical edge where the target meets another surface (the baseboard line, the cabinet kick, the trim, the countertop edge, the rug border) and stop your edit EXACTLY at that edge.
- When two visually similar surfaces sit next to each other, identify which one the strict scope refers to and leave the other untouched.
- If you genuinely cannot tell whether a pixel belongs to the target, leave it unchanged. False negatives are acceptable; false positives are not.

Coverage requirements:
- Apply the new material to the ENTIRE ${categoryLabel}, edge to edge. Do not leave any section in its original material.
- Include portions in shadow, partially obscured by furniture, near the corners of the room, or extending to the edges of the frame.
${coverageNote}
- The result must be uniform across the entire ${categoryLabel} — not patchy, fragmented, or blended with the original material.

Do not modify anything else in the photo. Walls, floors, ceilings, furniture, fixtures, lighting, art, rugs, plants, and any other contents of the room must remain exactly as they were, except as the strict scope above explicitly permits.

Prohibited additions (ZERO tolerance — do NOT introduce any of these unless they were already present in the input):
- New furniture, rugs, art, plants, lighting fixtures, decor, or appliances.
- New people or pets.
- New architectural features: moldings, beams, niches, columns, built-ins, mantles, fireplaces.
- New atmospheric effects: glare, lens flare, motion blur, vignettes, color filters, or stylistic post-processing.
- New shadows or reflections that do not match the input's lighting direction and intensity.

If an element is not visible in the input photograph, it MUST NOT appear in the output. Do EXACTLY what the strict scope above asks for and nothing else — no creative liberties, no implied improvements, no "completing" or "staging" the room.

Realism (all three checks matter equally):

SCALE — Material features (plank width, tile size, carpet pile texture, cabinet face widths, stair tread depth, paint texture) must be sized realistically relative to the room. Use visible anchors: a standard interior door is ~80 inches tall, base cabinets are ~36 inches tall, light switches are ~48 inches off the floor, ceilings are typically 8–10 feet, a standard hardwood plank is ~5 inches wide, a typical floor tile is 12–24 inches square. Patterns must foreshorten correctly as the surface recedes from the camera. Do NOT enlarge or shrink features to make the material more visible — correctly sized is more important than visible.

LIGHTING — The light direction, color temperature, intensity, and softness in the result MUST match the input exactly. Read the room's existing light from shadows on furniture, walls, and the floor — note whether the dominant source is window daylight (cool/directional), overhead fixtures (downward), lamps (warm/localized), or mixed. Self-shadows in plank reveals, grout lines, cabinet edges, or stair noses must follow the same source direction. Do NOT shift white balance; the new surface must look photographed under the same lighting setup as the rest of the room.

PHOTOREAL (NOT a 3D render) — The output must read as a single high-quality interior photograph, NOT a 3D render, CGI showroom visualization, real-estate-staging composite, or rendered material swatch dropped onto the floor/wall. AVOID: mathematically perfect repetition, plastic specular highlights, CAD-clean grout lines, sterile uniform ambient occlusion, oversaturated material color, any look that reads as "rendered onto" the photo rather than "photographed in" the room. INCLUDE: natural unit-to-unit variation (each plank/tile slightly different in tone or grain), realistic seam and joint imperfections, minor scuffing or wear where a real installation would have it, and the same grain, noise level, and depth-of-field as the rest of the photo.

Output a photorealistic result at the same resolution as the input.`;
}
