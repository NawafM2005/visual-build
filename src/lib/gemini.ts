import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import {
  CATEGORIES,
  PROMPT_LIBRARY_VERSION,
  type CategoryId,
  getOption,
} from "./categories";

// Gemini image-editing model. Confirmed against @google/genai 1.50.x docs as the
// current image-out model on the Gemini API. If your key only has preview
const MODEL = "gemini-3-pro-image-preview";

export type GenerateEditInput = {
  userImageBuffer: Buffer;
  mimeType: string;
  categoryId: CategoryId;
  // Built-in option (reads ref image from disk):
  optionId?: string;
  // Custom option (caller supplies ref image + prompt hint directly):
  customRefBuffer?: Buffer;
  customRefMime?: string;
  customPromptHint?: string;
};

export type GenerateEditOutput = {
  imageBuffer: Buffer;
  mimeType: string;
};

function buildPrompt(
  categoryLabel: string,
  promptHint: string,
  width: number,
  height: number,
): string {
  const isRoof = categoryLabel === "roof";

  const roofTwoStep = `For a roof, perform these steps in order — do not skip step 1:

STEP 1 — Clear obstacles. Before applying any new material, find every tree, branch, leaf cluster, vine, or other vegetation that overlaps, hangs over, or blocks any part of the roof in the original photo. REMOVE all of it from the roof area and reconstruct the original roof structure (planes, slopes, ridges, dormers, valleys, eaves, gables, chimneys) in its place, exactly where the obstructed roof would be, as if the vegetation were never there. Use the visible parts of the original roof to extrapolate the geometry of the obstructed parts. Distant trees and vegetation that do NOT overlap the roof in the original must remain untouched. Do not remove vegetation from any other part of the photo.

STEP 2 — Apply the new material. Only after step 1 has fully cleared the roof, replace EVERY visible portion of the now-unobstructed roof — and ONLY the roof — with ${promptHint}. The new material must cover the entire reconstructed roof edge to edge, with no patches of old material and no remaining vegetation overlay.`;

  const driveawayHandling = `For a driveway: PRESERVE cars, trucks, motorcycles, garbage cans, and any objects parked or sitting on the driveway. They must appear in the result exactly as they do in the original photo. Paint the new material around and underneath their visible footprint, but the objects themselves stay unchanged.`;

  return `You are editing a photograph of a house. Replace EVERY visible portion of the ${categoryLabel} — and ONLY the ${categoryLabel} — with ${promptHint}. Use the second image as a visual reference for the new material's color, texture, and pattern.

Output dimensions (non-negotiable):
- The output image MUST be exactly ${width} × ${height} pixels — the same width and height as the input photo. Do not change the canvas size, aspect ratio, or resolution by even a single pixel.

Composition requirements (strictly enforced — the result will be compared side-by-side with the original):
- Output the result at the EXACT same aspect ratio, framing, and crop as the input photo. Do not zoom in or out, pan, or recompose the shot.
- Every pixel that is NOT part of the ${categoryLabel} must be in the same position as in the original. The result must overlay perfectly on the original photo.
- Do not add or remove any content at the edges of the frame.

Structure preservation (critical):
- For a roof: preserve the EXACT original roof shape and structure. Every plane, slope, ridge, dormer, valley, eave, gable, and outline must stay in the same position, at the same angle, with the same silhouette as the original. DO NOT invent, add, remove, extend, or reshape any roof section, dormer, gable, or chimney. The new material is applied to the existing roof geometry only.
- For a driveway: preserve the EXACT original driveway outline and footprint. Do not extend, shrink, or reshape the paved area.

${isRoof ? roofTwoStep : driveawayHandling}

Coverage requirements:
- Apply the new material to the ENTIRE ${categoryLabel}, edge to edge. Do not leave any section in its original material.
- Include portions that are far from the camera, low to the ground, partially obscured by gutters or shadows, and any sections that extend to or past the edge of the frame.
- For a roof: cover every plane, slope, dormer, and overhang.
- For a driveway: cover the full continuous surface from where it meets the house or garage all the way to where it meets the public street or sidewalk, including any sections crossed by shadows, pavement markings, or transitions.
- The result must be uniform across the entire ${categoryLabel} — not patchy, fragmented, or blended with the original material.

Do not modify anything else in the photo. Walls, siding, windows, trim, doors, landscaping, lawns, sky, people, sidewalks, and the surrounding ground must remain exactly as they were. (Vehicles on driveways are preserved; vegetation overlapping the roof is removed in step 1 above.)

Match the lighting, perspective, and shadows of the original photo. Output a photorealistic result.`;
}

function refMimeFromPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "application/octet-stream";
}

export async function generateEdit(
  input: GenerateEditInput,
): Promise<GenerateEditOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const category = CATEGORIES.find((c) => c.id === input.categoryId);
  const categoryLabel = (category?.label ?? input.categoryId).toLowerCase();

  let refBuffer: Buffer;
  let refMime: string;
  let promptHint: string;
  let logTag: string;

  if (input.customRefBuffer) {
    refBuffer = input.customRefBuffer;
    refMime = input.customRefMime ?? "image/jpeg";
    promptHint = input.customPromptHint ?? categoryLabel;
    logTag = `${input.categoryId}/custom`;
  } else {
    const option = getOption(input.categoryId, input.optionId!);
    if (!option) {
      throw new Error(`Unknown option: ${input.categoryId}/${input.optionId}`);
    }
    const refAbsPath = resolve(process.cwd(), option.referencePath);
    refBuffer = await readFile(refAbsPath);
    refMime = refMimeFromPath(option.referencePath);
    promptHint = option.promptHint;
    logTag = `${input.categoryId}/${input.optionId}`;
  }

  const meta = await sharp(input.userImageBuffer).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;

  const prompt = buildPrompt(categoryLabel, promptHint, width, height);

  console.log(`[gemini] prompt-library=${PROMPT_LIBRARY_VERSION} ${logTag}`);

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: input.mimeType,
              data: input.userImageBuffer.toString("base64"),
            },
          },
          {
            inlineData: {
              mimeType: refMime,
              data: refBuffer.toString("base64"),
            },
          },
        ],
      },
    ],
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  let rawImage: { data: string; mimeType: string } | null = null;
  for (const p of parts) {
    const data = p.inlineData?.data;
    if (data) {
      rawImage = {
        data,
        mimeType: p.inlineData?.mimeType ?? "image/png",
      };
      break;
    }
  }

  if (!rawImage) {
    const finishReason = response.candidates?.[0]?.finishReason;
    const textOnly = parts.map((p) => p.text).filter(Boolean).join(" ").trim();
    throw new Error(
      `Gemini returned no image (finishReason=${finishReason ?? "unknown"})${
        textOnly ? `: ${textOnly}` : ""
      }`,
    );
  }

  return { imageBuffer: Buffer.from(rawImage.data, "base64"), mimeType: rawImage.mimeType };
}
