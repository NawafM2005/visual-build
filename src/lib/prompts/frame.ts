// Shared "frame" used by every per-category prompt builder.
// Holds the dimension lock, composition rules, generic coverage rules, and
// closing photoreal guidance. Per-category specifics (scope rules, structure
// preservation notes, special handling, coverage notes) plug in as strings.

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

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — the same width and height as the input photo. Do not change the canvas size, aspect ratio, or resolution by even a single pixel.

Composition requirements (strictly enforced — the result will be compared side-by-side with the original):
- Output the result at the EXACT same aspect ratio, framing, and crop as the input photo. Do not zoom in or out, pan, or recompose the shot.
- Every pixel that is NOT part of the ${categoryLabel} must be in the same position as in the original. The result must overlay perfectly on the original photo.
- Do not add or remove any content at the edges of the frame.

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

Match the lighting, perspective, and shadows of the original photo. Output a photorealistic result.`;
}
