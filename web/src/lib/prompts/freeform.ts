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

Match the lighting, perspective, and shadows of the input photo. Output a photorealistic result at the same resolution as the input.`;
}
