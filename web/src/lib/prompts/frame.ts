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
Coverage requirements:
- Apply the new material to the ENTIRE ${categoryLabel}, edge to edge. Do not leave any section in its original material.
- Include portions that are far from the camera, low to the ground, partially obscured by gutters or shadows, and any sections that extend to or past the edge of the frame.
${coverageNote}
- The result must be uniform across the entire ${categoryLabel} — not patchy, fragmented, or blended with the original material.

Do not modify anything else in the photo. Walls, siding, windows, trim, doors, landscaping, lawns, sky, people, sidewalks, and the surrounding ground must remain exactly as they were, except as the strict scope above explicitly permits.

Match the lighting, perspective, and shadows of the input photo. Output a photorealistic result at the same resolution as the input.`;
}
