// Freeform builder — used when the user picks the top-level "Custom" tab.
// No category scope; the user's text is the entire instruction. Shared frame
// rules (dimension lock, composition, photorealism) still apply.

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

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — the same width and height as the input photo. Do not change the canvas size, aspect ratio, or resolution by even a single pixel.

Composition requirements (strictly enforced — the result will be compared side-by-side with the original):
- Output the result at the EXACT same aspect ratio, framing, and crop as the input photo. Do not zoom in or out, pan, or recompose the shot.
- Every pixel that is NOT part of the modification described above must remain in the same position as in the original. The result must overlay perfectly on the original photo.
- Do not add or remove any content at the edges of the frame.

Scope:
- Apply ONLY the change described in the user's instruction. Do not edit any other element of the photo. If the instruction is ambiguous about scope, choose the smallest plausible interpretation that satisfies it.
- Preserve people, vehicles, pets, vegetation, sky, walls, doors, windows, the roof, and the surrounding landscape unless the user's instruction explicitly targets them.

Match the lighting, perspective, and shadows of the original photo. Output a photorealistic result.`;
}
