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
import { generateImageEdit as openaiImageEdit } from "./openai-image";

// Image-editing pipeline — three-tier fallback:
//   1. Gemini Pro     (PRIMARY)    — best quality when available
//   2. OpenAI         (fallback)   — independent provider for capacity dips
//   3. Gemini Flash   (last resort) — fastest, always responsive
//
// Both Gemini model IDs remain env-overridable for emergency swaps.
const GEMINI_PRO_MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";
const GEMINI_FLASH_MODEL =
  process.env.GEMINI_BACKUP_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image-preview";

type GenContents = Parameters<GoogleGenAI["models"]["generateContent"]>[0]["contents"];

type FallbackOutput = {
  image: { data: string; mimeType: string };
  usedBackupModel: boolean;
  modelUsed: string;
};

// Capacity / transient errors we can safely retry on a different provider.
// NOT used for safety blocks (no-image responses) — those are content/policy
// and retrying just burns quota for the same answer.
//
// Network-layer failures ("fetch failed", ECONNRESET, ECONNREFUSED, ETIMEDOUT,
// ENOTFOUND, EAI_AGAIN, socket hang up) are also retryable — they mean the
// request never reached the provider's app layer, so a different provider may
// still succeed.
const CAPACITY_ERR_RE =
  /\b5\d\d\b|UNAVAILABLE|overloaded|rate_limit|server_error|fetch failed|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up/i;

// Per-attempt budgets. The route has a 110s hard deadline, so the sum of
// these timeouts must stay under that.
//   Gemini Pro (primary)  : 45s — fair shot for quality output under load
//   OpenAI (fallback)     : 30s — kept tight so Flash always has budget left
//   Gemini Flash (last)   : 30s — Flash can also stall on the network layer;
//                                 cap it so a bad day doesn't leave the route
//                                 pinned for 5+ minutes
const GEMINI_PRO_PRIMARY_TIMEOUT_MS = 45_000;
const OPENAI_FALLBACK_TIMEOUT_MS = 30_000;
const GEMINI_FLASH_LAST_TIMEOUT_MS = 30_000;

// Extract the text prompt and the first one or two inline images from a
// Gemini-shaped `contents` payload so we can re-send them to OpenAI's
// /v1/images/edits endpoint when Gemini is overloaded. The user image always
// comes first; the optional reference image comes second (matches how the
// callers build the parts array).
function extractOpenAIInput(contents: GenContents):
  | {
      prompt: string;
      userImage: { buffer: Buffer; mimeType: string };
      referenceImage?: { buffer: Buffer; mimeType: string };
    }
  | null {
  const items = Array.isArray(contents) ? contents : [contents];
  let prompt = "";
  const images: Array<{ buffer: Buffer; mimeType: string }> = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || !("parts" in item) || !item.parts) continue;
    for (const part of item.parts) {
      if (typeof (part as { text?: string }).text === "string") {
        prompt += (part as { text: string }).text + "\n";
      }
      const inline = (part as { inlineData?: { data?: string; mimeType?: string } }).inlineData;
      if (inline?.data) {
        images.push({
          buffer: Buffer.from(inline.data, "base64"),
          mimeType: inline.mimeType ?? "image/png",
        });
      }
    }
  }
  prompt = prompt.trim();
  if (!prompt || images.length === 0) return null;
  return {
    prompt,
    userImage: images[0],
    referenceImage: images[1],
  };
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  args: { contents: GenContents; signal?: AbortSignal },
  logTag: string,
): Promise<FallbackOutput> {
  async function runGemini(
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

  async function runOpenAI(
    signal?: AbortSignal,
  ): Promise<{ data: string; mimeType: string }> {
    const input = extractOpenAIInput(args.contents);
    if (!input) throw new Error("Could not extract OpenAI input from contents payload");
    const result = await openaiImageEdit({
      prompt: input.prompt,
      userImage: input.userImage,
      referenceImage: input.referenceImage,
      signal,
    });
    return {
      data: result.buffer.toString("base64"),
      mimeType: result.mimeType,
    };
  }

  function isRecoverable(err: unknown, perAttemptTimeout: AbortSignal): boolean {
    if (args.signal?.aborted) return false; // route deadline / client disconnect → propagate
    const msg = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : "";
    const isCapacityErr = CAPACITY_ERR_RE.test(msg);
    const isAttemptTimeout =
      perAttemptTimeout.aborted || name === "AbortError" || /aborted|timeout/i.test(msg);
    return isCapacityErr || isAttemptTimeout;
  }

  // ── Tier 1: Gemini Pro (primary) ──────────────────────────────────────
  const geminiProTimeout = AbortSignal.timeout(GEMINI_PRO_PRIMARY_TIMEOUT_MS);
  const geminiProSignal = args.signal
    ? AbortSignal.any([args.signal, geminiProTimeout])
    : geminiProTimeout;
  try {
    const image = await runGemini(GEMINI_PRO_MODEL, geminiProSignal);
    console.log(`[image-model] ${GEMINI_PRO_MODEL} ok (${logTag})`);
    return { image, usedBackupModel: false, modelUsed: GEMINI_PRO_MODEL };
  } catch (err) {
    if (!isRecoverable(err, geminiProTimeout)) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    console.log(
      `[image-model] ${GEMINI_PRO_MODEL} failed (${msg.slice(0, 160)}) → trying openai (${logTag})`,
    );
    // fall through to OpenAI
  }

  // ── Tier 2: OpenAI gpt-image-1 (fallback) ─────────────────────────────
  const openaiAvailable = !!process.env.OPENAI_API_KEY?.trim();
  if (openaiAvailable) {
    const openaiTimeout = AbortSignal.timeout(OPENAI_FALLBACK_TIMEOUT_MS);
    const openaiSignal = args.signal
      ? AbortSignal.any([args.signal, openaiTimeout])
      : openaiTimeout;
    try {
      const image = await runOpenAI(openaiSignal);
      console.log(`[image-model] openai/gpt-image-1 ok (${logTag})`);
      return { image, usedBackupModel: true, modelUsed: "openai/gpt-image-1" };
    } catch (err) {
      if (!isRecoverable(err, openaiTimeout)) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      console.log(
        `[image-model] openai failed (${msg.slice(0, 160)}) → trying ${GEMINI_FLASH_MODEL} (${logTag})`,
      );
      // fall through to Gemini Flash
    }
  }

  // ── Tier 3: Gemini Flash (last resort) ────────────────────────────────
  if (GEMINI_FLASH_MODEL === GEMINI_PRO_MODEL) {
    throw new Error("All image-edit models exhausted");
  }
  const flashTimeout = AbortSignal.timeout(GEMINI_FLASH_LAST_TIMEOUT_MS);
  const flashSignal = args.signal
    ? AbortSignal.any([args.signal, flashTimeout])
    : flashTimeout;
  const image = await runGemini(GEMINI_FLASH_MODEL, flashSignal);
  console.log(`[image-model] ${GEMINI_FLASH_MODEL} ok (${logTag})`);
  return { image, usedBackupModel: true, modelUsed: GEMINI_FLASH_MODEL };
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

// Payload-size guardrails for every image we send to the model.
//
// The wire path through residential ISPs / TLS proxies tends to drop large
// multipart/JSON bodies mid-upload (Undici surfaces this as
// "TypeError: fetch failed" caused by ECONNRESET). Confirmed via
// scripts/diag-network.ts: sending a 7 MB reference PNG resets the OpenAI
// connection 100% of the time on this network, while a 164 KB JPEG version
// of the same reference succeeds every time.
//
// These helpers apply to ALL inbound images regardless of source:
//   - prepareReferenceForModel: built-in PNG swatches AND custom-option /
//     custom-category JPEG/PNG uploads from users.
//   - prepareUserImageForModel: the house photo (phone uploads can be 5–10
//     MB).
//
// Reference images: 768×768 q85 is plenty — the model only needs to see the
// material's color and texture, not pixel-perfect detail.
//
// User images: kept larger (2048×2048 q90) because the output resolution
// tracks the input, and the user expects a high-res result they can hand to
// a customer.

const REF_TARGET_DIM = 768;
const REF_JPEG_QUALITY = 85;
const USER_IMG_MAX_DIM = 2048;
const USER_IMG_MAX_BYTES = 2_500_000; // ~2.5 MB
const USER_IMG_JPEG_QUALITY = 90;

async function prepareReferenceForModel(
  buffer: Buffer,
): Promise<{ buffer: Buffer; mimeType: "image/jpeg" }> {
  const out = await sharp(buffer)
    .resize({ width: REF_TARGET_DIM, height: REF_TARGET_DIM, fit: "inside" })
    .jpeg({ quality: REF_JPEG_QUALITY })
    .toBuffer();
  return { buffer: out, mimeType: "image/jpeg" };
}

// Pass-through when the photo is already small enough; resize+re-encode only
// when it would push the payload past the wire-failure threshold.
async function prepareUserImageForModel(
  buffer: Buffer,
  mimeType: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (buffer.length <= USER_IMG_MAX_BYTES) {
    return { buffer, mimeType };
  }
  const meta = await sharp(buffer).metadata();
  const longSide = Math.max(meta.width ?? 0, meta.height ?? 0);
  const needsResize = longSide > USER_IMG_MAX_DIM;

  let pipeline = sharp(buffer);
  if (needsResize) {
    pipeline = pipeline.resize({
      width: USER_IMG_MAX_DIM,
      height: USER_IMG_MAX_DIM,
      fit: "inside",
    });
  }
  const out = await pipeline.jpeg({ quality: USER_IMG_JPEG_QUALITY }).toBuffer();
  return { buffer: out, mimeType: "image/jpeg" };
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

  // Downscale the reference (built-in disk PNG, custom-option upload, or
  // custom-category upload) before sending. Without this, OpenAI ECONNRESETs
  // mid-upload and Gemini times out just receiving the payload. Confirmed by
  // scripts/diag-network.ts.
  if (refBuffer) {
    const before = refBuffer.length;
    const shrunk = await prepareReferenceForModel(refBuffer);
    refBuffer = shrunk.buffer;
    refMime = shrunk.mimeType;
    if (before > shrunk.buffer.length * 1.5) {
      console.log(
        `[gemini] shrunk ref ${(before / 1024).toFixed(0)}KB → ${(shrunk.buffer.length / 1024).toFixed(0)}KB`,
      );
    }
  }

  // Same defensive cap for the user's house photo. Phone uploads can be
  // 5–10 MB, which trips the same wire-failure mode.
  const userBefore = input.userImageBuffer.length;
  const preparedUser = await prepareUserImageForModel(
    input.userImageBuffer,
    input.mimeType,
  );
  if (userBefore > preparedUser.buffer.length * 1.5) {
    console.log(
      `[gemini] shrunk user image ${(userBefore / 1024).toFixed(0)}KB → ${(preparedUser.buffer.length / 1024).toFixed(0)}KB`,
    );
  }

  const meta = await sharp(preparedUser.buffer).metadata();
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
        mimeType: preparedUser.mimeType,
        data: preparedUser.buffer.toString("base64"),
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

// ──────────────────────────────────────────────────────────────────────────────
// Enhance Quality
// ──────────────────────────────────────────────────────────────────────────────
// Same plumbing as cleanup, but the prompt is strictly a quality uplift:
// sharpen, denoise, recover detail. NO scene changes. NO recompose. NO removal
// of vegetation. NO addition of any element. The output must look like the
// SAME photograph captured with a better camera/lens — not a re-render.

const ENHANCE_PROMPT = `Treat the attached image as the same photograph. Your job is to OUTPUT A HIGHER-QUALITY VERSION OF THE SAME PHOTO — exactly the same scene, same framing, same composition, same content — but with markedly sharper detail, cleaner edges, lower noise, and richer micro-texture, as if the original were shot with a much better camera and lens.

Treat this as pixel-faithful image enhancement, not a creative repaint:

1. SHARPEN edges and micro-detail across the entire frame. Recover legible detail where the original is soft or motion-blurred. Edges should be crisp but never haloed or over-sharpened.

2. DENOISE smoothly. Remove sensor noise, banding, and JPEG/compression artifacts without smearing texture or producing plasticky "AI-smoothed" surfaces.

3. RECOVER true texture on surfaces that are present in the original — visible roof shingles, siding boards, brick courses, window mullions, door panels, driveway grain, paver joints, lawn blades, foliage detail. The textures must match the materials already in the photo; do not invent textures the image does not contain.

4. CORRECT tonal range gently. Lift mid-tones, recover blown highlights and crushed shadows only where the original suggests them, keep colors faithful to the original (do not shift the color palette, do not warm or cool the scene, do not boost saturation beyond a tasteful natural look).

5. PRESERVE the original photo's exact framing and composition. Same crop, same aspect ratio, same camera angle, same field of view, same horizon line, same vanishing points. The result must overlay onto the original pixel-for-pixel; only sharpness, detail, and noise have changed.

PROHIBITED — zero tolerance:
- DO NOT add, remove, move, or substitute any element of the scene. Every house, vehicle, tree, plant, person, animal, sign, fence, light fixture, door, window, walkway, lawn, sky, cloud, and object in the original photo must remain in exactly the same position, at the same size, with the same identity in the result.
- DO NOT remove vegetation, even when it overlaps the house. (Cleanup mode does that — this is enhance only.)
- DO NOT recolor any surface or repaint any material. Roofs, siding, doors, windows, driveways, lawns, skies, etc. keep their original colors.
- DO NOT change weather, time of day, or lighting direction. Shadows must point the same way as in the original.
- DO NOT crop, zoom, pan, or reframe. The output canvas matches the input canvas exactly.
- DO NOT add atmospheric effects (sun rays, lens flare, fog, rain, bokeh, vignetting) that are not already in the input.
- DO NOT stylize. No painterly look, no illustration, no HDR halos, no plastic skin, no over-saturated retouch.

Output as a single photorealistic image at the same orientation, aspect ratio, and full resolution as the input. The result must read as a higher-resolution capture of the exact same moment.`;

export async function enhancePhoto(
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
    `[gemini] prompt-library=${PROMPT_LIBRARY_VERSION} enhance upscaled=${upscaledBuffer.length}b`,
  );

  const ai = new GoogleGenAI({ apiKey });

  const { image, usedBackupModel } = await generateContentWithFallback(
    ai,
    {
      contents: [
        {
          role: "user",
          parts: [
            { text: ENHANCE_PROMPT },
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
    "enhance",
  );

  return {
    imageBuffer: Buffer.from(image.data, "base64"),
    mimeType: image.mimeType,
    usedBackupModel,
  };
}
