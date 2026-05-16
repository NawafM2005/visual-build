import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import {
  CATEGORIES,
  PROMPT_LIBRARY_VERSION,
  type CategoryId,
  builtinReferenceDiskPath,
  getOption,
} from "./categories";
import { BUILT_IN_PROMPTS, buildCustomCategoryPrompt, buildFreeformPrompt } from "./prompts";

// Gemini image-editing models. Both env-overridable, both `.trim()`'d.
// PRIMARY is what we hit first; BACKUP is used automatically when PRIMARY
// returns a 503 / UNAVAILABLE / overloaded error. If both fail, the route's
// existing 503 / MODEL_UNAVAILABLE response takes over.
const PRIMARY_MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";
const BACKUP_MODEL =
  process.env.GEMINI_BACKUP_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image-preview";

type GenContents = Parameters<GoogleGenAI["models"]["generateContent"]>[0]["contents"];

type FallbackOutput = {
  image: { data: string; mimeType: string };
  usedBackupModel: boolean;
  modelUsed: string;
};

// Capacity errors we can safely retry against the backup. NOT used for safety
// blocks (no-image responses) — those are content/policy, not capacity, and
// retrying just burns quota for the same answer.
const CAPACITY_ERR_RE = /\b503\b|UNAVAILABLE|overloaded/i;

// Per-attempt budget for the primary model. When Pro is overloaded the SDK
// can hold the connection open well past the user-perceptible threshold; if
// we let it run to the route's 110s deadline we never get a chance to try
// the backup. 45s gives Pro a fair shot when it's slow-but-eventually-OK
// (occasionally lands at 40-45s under load) and still leaves ~65s of the
// route budget for the backup call (Flash typical 25-30s).
const PRIMARY_ATTEMPT_TIMEOUT_MS = 45_000;

async function generateContentWithFallback(
  ai: GoogleGenAI,
  args: { contents: GenContents; signal?: AbortSignal },
  logTag: string,
): Promise<FallbackOutput> {
  async function runOnce(
    model: string,
    signal?: AbortSignal,
  ): Promise<{ data: string; mimeType: string }> {
    const response = await ai.models.generateContent({
      model,
      contents: args.contents,
      ...(signal ? { config: { abortSignal: signal } } : {}),
    });
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    for (const p of parts) {
      const data = p.inlineData?.data;
      if (data) return { data, mimeType: p.inlineData?.mimeType ?? "image/png" };
    }
    const finishReason = response.candidates?.[0]?.finishReason;
    const textOnly = parts.map((p) => p.text).filter(Boolean).join(" ").trim();
    throw new Error(
      `Gemini returned no image (finishReason=${finishReason ?? "unknown"})${
        textOnly ? `: ${textOnly}` : ""
      }`,
    );
  }

  // Layer a per-attempt timeout on top of the route-level signal for the
  // primary call. If primary times out OR returns 503/UNAVAILABLE, fall back.
  const primaryTimeout = AbortSignal.timeout(PRIMARY_ATTEMPT_TIMEOUT_MS);
  const primarySignal = args.signal
    ? AbortSignal.any([args.signal, primaryTimeout])
    : primaryTimeout;

  try {
    const image = await runOnce(PRIMARY_MODEL, primarySignal);
    return { image, usedBackupModel: false, modelUsed: PRIMARY_MODEL };
  } catch (err) {
    // Did the route-level signal abort? If so, the user disconnected or the
    // outer 110s deadline fired — don't retry, propagate.
    if (args.signal?.aborted) throw err;

    const msg = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : "";
    const isCapacityErr = CAPACITY_ERR_RE.test(msg);
    // Primary attempt timed out without route signal firing → treat as a
    // capacity-style failure and try backup. AbortError vs DOMException both
    // surface here depending on Node/SDK version.
    const isPrimaryTimeout =
      primaryTimeout.aborted || name === "AbortError" || /aborted|timeout/i.test(msg);

    const canFallback =
      (isCapacityErr || isPrimaryTimeout) && BACKUP_MODEL !== PRIMARY_MODEL;
    if (!canFallback) throw err;

    console.log(
      `[gemini] primary ${isPrimaryTimeout ? "timeout" : "503"} → backup ${BACKUP_MODEL} (${logTag})`,
    );
    // Backup uses the original route-level signal — it gets the full
    // remaining budget (up to ~70s of the route's 110s deadline).
    const image = await runOnce(BACKUP_MODEL, args.signal);
    return { image, usedBackupModel: true, modelUsed: BACKUP_MODEL };
  }
}

export type GenerateEditInput = {
  // Optional abort signal — when it fires (route deadline or client disconnect),
  // the SDK stops retrying and throws AbortError instead of pinning the
  // function until maxDuration.
  signal?: AbortSignal;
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
  // True when the primary model 503'd and we silently retried on the backup.
  // Caller can surface this in the UI so users understand the quality dip.
  usedBackupModel?: boolean;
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
    const refDiskPath = builtinReferenceDiskPath(input.categoryId!, input.optionId!);
    const refAbsPath = resolve(process.cwd(), refDiskPath);
    refBuffer = await readFile(refAbsPath);
    refMime = refMimeFromPath(refDiskPath);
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

  const { image, usedBackupModel } = await generateContentWithFallback(
    ai,
    {
      contents: [{ role: "user", parts }],
      signal: input.signal,
    },
    logTag,
  );

  return {
    imageBuffer: Buffer.from(image.data, "base64"),
    mimeType: image.mimeType,
    usedBackupModel,
  };
}

const CLEANUP_PROMPT = `Treat the attached image as a low-quality reference photo. Your job is to FULLY REPAINT the same scene as a brand-new, professionally-shot high-resolution photograph of the primary house — not a touch-up, not a filter, a complete re-render. Render every pixel from scratch at the full canvas resolution you are given.

Use the reference only to determine: which house is the subject, its overall geometry, its materials and colors, the position of windows and doors, the layout of the front yard, and the lighting direction. Then redraw the scene as if a professional architectural photographer captured the same house with a full-frame DSLR, on a clear day, at the same time of day and from the same angle.

While repainting, do all of the following:

1. REMOVE all foliage that visually covers or obscures the primary house — trees, branches, leaves, bushes, vines. Where foliage hid part of the house, invent a plausible continuation of the wall, siding, roofline, window, or trim that would have been behind it. Match the lighting, color, and perspective of the rest of the house exactly.

2. REFRAME so the primary house is the subject. Crop in or zoom in so the primary house fills most of the frame and is horizontally and vertically centered, with comfortable but not excessive margin on all sides. Exclude neighboring houses, adjacent properties, and other buildings that are not the primary subject. The primary house is the one most central, largest, and most directly facing the camera in the reference.

3. UPSCALE — render every surface to true high-resolution detail. Paint:
   - Roof shingles as individually visible shingles with edges and shadows, not blurred bands.
   - Siding (clapboard, vinyl, stucco, brick, stone) with crisp seams, grout lines, and material texture.
   - Window glass with realistic reflections, mullions, and frames; no smeared rectangles.
   - Doors with visible panels, hardware, and trim.
   - Trim, gutters, downspouts, fascia as clean architectural lines.
   - Driveway and walkway with realistic surface texture (asphalt grain, concrete pour lines, paver joints).
   - Lawn and ground cover with believable grass blades and ground texture, not a green smear.

4. KEEP the result strictly photorealistic. No painterly strokes, no illustration look, no plastic skin-like surfaces, no soft AI smoothing, no over-sharpened halos, no extra detail invented where the reference shows none (do not add fictional roof features, fictional chimneys, fictional landscaping). Match the actual house — just render it crisply, as if shot with much better equipment.

Preserve from the reference (do not invent or remove these):
- The primary house's overall shape, color palette, and material types.
- Vehicles parked at the primary house, mailboxes, signs, address plates, lights, fences, planters.
- People or pets that are present (if any).
- The Google "© Google" watermark burned into the image — keep it visible, do not crop it out.

Output as a single sharp landscape photograph that fully uses the canvas you are given. No stretching, no skew, no distortion, no aspect-ratio change from the reference's natural landscape orientation.`;

// Pre-upscale the cleanup input so Gemini Pro renders onto a bigger canvas.
// The model preserves rather than enlarges input resolution, so handing it
// more pixels is the only reliable way to get a sharper output.
const CLEANUP_UPSCALE_TARGET = 2560;

async function preUpscaleForCleanup(
  imageBuffer: Buffer,
): Promise<{ buffer: Buffer; mimeType: "image/jpeg" }> {
  const meta = await sharp(imageBuffer).metadata();
  const longSide = Math.max(meta.width ?? 0, meta.height ?? 0);

  if (longSide === 0 || longSide >= CLEANUP_UPSCALE_TARGET) {
    const buffer = await sharp(imageBuffer).jpeg({ quality: 92 }).toBuffer();
    return { buffer, mimeType: "image/jpeg" };
  }

  const scale = Math.min(2, CLEANUP_UPSCALE_TARGET / longSide);
  const targetWidth = Math.round((meta.width ?? longSide) * scale);

  const buffer = await sharp(imageBuffer)
    .resize({ width: targetWidth, kernel: "lanczos3" })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { buffer, mimeType: "image/jpeg" };
}

export async function cleanupHousePhoto(
  imageBuffer: Buffer,
  // Kept for API stability; preUpscaleForCleanup normalizes to JPEG.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _mimeType: string,
  signal?: AbortSignal,
): Promise<GenerateEditOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const { buffer: upscaledBuffer, mimeType: upscaledMime } =
    await preUpscaleForCleanup(imageBuffer);

  console.log(
    `[gemini] prompt-library=${PROMPT_LIBRARY_VERSION} cleanup/repaint upscaled=${upscaledBuffer.length}b`,
  );

  const ai = new GoogleGenAI({ apiKey });

  const { image, usedBackupModel } = await generateContentWithFallback(
    ai,
    {
      contents: [
        {
          role: "user",
          parts: [
            { text: CLEANUP_PROMPT },
            {
              inlineData: {
                mimeType: upscaledMime,
                data: upscaledBuffer.toString("base64"),
              },
            },
          ],
        },
      ],
      signal,
    },
    "cleanup",
  );

  return {
    imageBuffer: Buffer.from(image.data, "base64"),
    mimeType: image.mimeType,
    usedBackupModel,
  };
}
