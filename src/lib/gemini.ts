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
import { BUILT_IN_PROMPTS, buildCustomCategoryPrompt, buildFreeformPrompt } from "./prompts";

// Gemini image-editing model. Override via env (e.g. GEMINI_IMAGE_MODEL=
// gemini-3-pro-image-preview) to swap without a code change. Falls back to the
// newest flash preview that we've confirmed works on the public API.
const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";

export type GenerateEditInput = {
  userImageBuffer: Buffer;
  mimeType: string;
  // Built-in category id, "custom" sentinel for the saved custom-category path,
  // or null when in the top-level freeform mode (no category at all).
  categoryId: CategoryId | null;
  // Built-in option (reads ref image from disk):
  optionId?: string;
  // Custom option (caller supplies ref image + prompt hint directly):
  customRefBuffer?: Buffer;
  customRefMime?: string;
  customPromptHint?: string;
  // Stage 21+ — business-defined custom category. When set, the builder uses
  // the user-supplied target/preserve hints instead of a built-in template.
  customCategoryPrompt?: {
    targetDescription: string;
    preserveHints: string;
    categoryLabel: string; // e.g. "Fence" — drives "the X" phrasing in the frame
  };
  // Stage 22+ — user typed a freeform prompt in the dashboard textbox.
  // When categoryId is set, used as the promptHint inside the per-category
  // frame. When categoryId is null, the standalone freeform builder is used.
  freeformPromptHint?: string;
};

export type GenerateEditOutput = {
  imageBuffer: Buffer;
  mimeType: string;
};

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

  const builtInCategory = input.categoryId
    ? CATEGORIES.find((c) => c.id === input.categoryId)
    : undefined;
  const categoryLabel = (
    input.customCategoryPrompt?.categoryLabel ??
    builtInCategory?.label ??
    input.categoryId ??
    "edit"
  ).toLowerCase();

  const isStandaloneFreeform =
    input.categoryId === null &&
    !input.customCategoryPrompt &&
    !!input.freeformPromptHint;

  let refBuffer: Buffer | null = null;
  let refMime: string | null = null;
  let promptHint: string;
  let logTag: string;

  if (input.customRefBuffer) {
    refBuffer = input.customRefBuffer;
    refMime = input.customRefMime ?? "image/jpeg";
    promptHint = input.freeformPromptHint ?? input.customPromptHint ?? categoryLabel;
    logTag = `${input.categoryId ?? "freeform"}/${input.freeformPromptHint ? "freeform" : "custom"}`;
  } else if (isStandaloneFreeform || (input.freeformPromptHint && !input.optionId)) {
    promptHint = input.freeformPromptHint!;
    logTag = `${input.categoryId ?? "freeform"}/freeform-noref`;
  } else {
    const option = input.categoryId ? getOption(input.categoryId, input.optionId!) : null;
    if (!option) {
      throw new Error(`Unknown option: ${input.categoryId}/${input.optionId}`);
    }
    const refAbsPath = resolve(process.cwd(), option.referencePath);
    refBuffer = await readFile(refAbsPath);
    refMime = refMimeFromPath(option.referencePath);
    promptHint = input.freeformPromptHint ?? option.promptHint;
    logTag = `${input.categoryId}/${input.optionId}`;
  }

  const meta = await sharp(input.userImageBuffer).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;

  let prompt: string;
  if (isStandaloneFreeform) {
    prompt = buildFreeformPrompt({
      promptHint,
      width,
      height,
      hasReferenceImage: !!refBuffer,
    });
  } else if (input.customCategoryPrompt) {
    prompt = buildCustomCategoryPrompt({
      categoryLabel,
      promptHint,
      width,
      height,
      targetDescription: input.customCategoryPrompt.targetDescription,
      preserveHints: input.customCategoryPrompt.preserveHints,
    });
  } else if (input.categoryId && BUILT_IN_PROMPTS[input.categoryId]) {
    const builder = BUILT_IN_PROMPTS[input.categoryId];
    prompt = builder({ categoryLabel, promptHint, width, height });
  } else {
    throw new Error(`No prompt builder for category: ${input.categoryId}`);
  }

  console.log(`[gemini] prompt-library=${PROMPT_LIBRARY_VERSION} ${logTag}`);

  const ai = new GoogleGenAI({ apiKey });

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [
    { text: prompt },
    {
      inlineData: {
        mimeType: input.mimeType,
        data: input.userImageBuffer.toString("base64"),
      },
    },
  ];

  if (refBuffer && refMime) {
    parts.push({
      inlineData: {
        mimeType: refMime,
        data: refBuffer.toString("base64"),
      },
    });
  }

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts }],
  });

  const responseParts = response.candidates?.[0]?.content?.parts ?? [];
  let rawImage: { data: string; mimeType: string } | null = null;
  for (const p of responseParts) {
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
    const textOnly = responseParts.map((p) => p.text).filter(Boolean).join(" ").trim();
    throw new Error(
      `Gemini returned no image (finishReason=${finishReason ?? "unknown"})${
        textOnly ? `: ${textOnly}` : ""
      }`,
    );
  }

  return { imageBuffer: Buffer.from(rawImage.data, "base64"), mimeType: rawImage.mimeType };
}

const CLEANUP_PROMPT = `You are editing a photograph of a house. You have TWO tasks:

1. Remove trees, branches, leaves, bushes, vines, and any foliage that visually covers or obscures any part of the primary house.
2. Reframe (crop and/or zoom) the photo so the primary house fills the frame. Exclude neighboring houses, adjacent properties, and other buildings that are not the primary subject. The primary house is the one that is most central, largest, and most directly facing the camera.

Preserve EVERYTHING else inside the new frame exactly as it appears in the original photo:
- The primary house itself: walls, roof, doors, windows, trim, siding, gutters, chimneys.
- Vehicles parked at the primary house (cars, trucks, motorcycles, bikes).
- Hardscape belonging to the primary house: driveway, walkway, front steps, the portion of the sidewalk and street directly in front of it.
- Small objects on the primary property: mailboxes, signs, address plates, lights, hose reels, fences, planters, garbage bins.
- People, pets, or any other living thing that is not vegetation.
- Sky and ground immediately around the primary house.
- Any text or watermarks burned into the image — leave them untouched and do not crop them out (the Google watermark must remain visible).

Where foliage is removed and the house is revealed, reconstruct the hidden surface plausibly: continue the wall, siding, roofline, window, or trim that was behind the foliage. Match the lighting, color, texture, and perspective of the surrounding visible house surface so the result looks like a single naturally-photographed image.

Do not stretch, skew, or distort the image. Keep a natural rectangular aspect ratio (landscape or close to the original). Render the result with maximum detail and photographic clarity. Photorealistic — no painterly or illustrated look.`;

export async function cleanupHousePhoto(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<GenerateEditOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  console.log(`[gemini] prompt-library=${PROMPT_LIBRARY_VERSION} cleanup/tree-removal`);

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: CLEANUP_PROMPT },
          {
            inlineData: {
              mimeType,
              data: imageBuffer.toString("base64"),
            },
          },
        ],
      },
    ],
  });

  const responseParts = response.candidates?.[0]?.content?.parts ?? [];
  let rawImage: { data: string; mimeType: string } | null = null;
  for (const p of responseParts) {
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
    const textOnly = responseParts.map((p) => p.text).filter(Boolean).join(" ").trim();
    throw new Error(
      `Gemini returned no image (finishReason=${finishReason ?? "unknown"})${
        textOnly ? `: ${textOnly}` : ""
      }`,
    );
  }

  return { imageBuffer: Buffer.from(rawImage.data, "base64"), mimeType: rawImage.mimeType };
}
