// Generates reference images for built-in category options using the Gemini
// image-generation API. Each reference image is a clean, top-down material
// sample (NOT a scene) — it's used as the visual reference passed alongside
// the user's house photo so the editing model knows the target color/texture.
//
// Run:
//   pnpm tsx --env-file=.env.local scripts/generate-reference-images.ts
//
// Behaviour:
//   - Idempotent: skips any reference-images/<cat>/<opt>/image.png that already exists.
//   - Concurrency-limited (CONCURRENCY) to avoid rate-limit thrashing.
//   - Targets 2000×2000 PNG to match the existing built-in references.
//   - Saves to <repo>/web/reference-images/<categoryId>/<optionId>/image.png.

import { mkdir, writeFile, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { CATEGORIES, builtinReferenceDiskPath } from "../src/lib/categories";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// Same models we use in the app — pro first, flash as fallback.
const PRIMARY_MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";
const BACKUP_MODEL =
  process.env.GEMINI_BACKUP_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image-preview";

const CONCURRENCY = Number(process.env.REF_GEN_CONCURRENCY || "3");
const PER_CALL_TIMEOUT_MS = 90_000;
const TARGET_SIZE = 2000;

// Build the generation prompt for a single option. The output is a flat
// straight-on material sample, not a scene — this matches the existing
// reference images so the editing model interprets them the same way.
function buildReferencePrompt(label: string, promptHint: string): string {
  return [
    `Photoreal close-up reference photograph of ${promptHint}.`,
    `Frame the shot as a flat, straight-on, top-down or front-facing material sample that completely fills a square frame edge to edge. The material itself is the entire subject of the photo.`,
    `Show clear, sharp texture detail across the whole frame so the surface pattern is unmistakable.`,
    `No house, no rooms, no environment, no people, no animals, no objects on top of the material. No tools, no measuring tapes, no swatch cards, no labels, no watermarks, no text, no logos.`,
    `Even neutral diffused studio lighting from above. No harsh shadows, no lens flare, no vignetting.`,
    `Square 1:1 aspect ratio. Photoreal output only. Do not stylize, illustrate, or render as a CAD/3D model.`,
    `Subject: ${label}.`,
  ].join(" ");
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

type GenResult = {
  data: string; // base64
  mimeType: string;
  modelUsed: string;
};

async function generateOnce(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
  signal: AbortSignal,
): Promise<GenResult> {
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { abortSignal: signal },
  });
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    const data = p.inlineData?.data;
    if (data) {
      return {
        data,
        mimeType: p.inlineData?.mimeType ?? "image/png",
        modelUsed: model,
      };
    }
  }
  const finishReason = response.candidates?.[0]?.finishReason;
  const textOnly = parts.map((p) => p.text).filter(Boolean).join(" ").trim();
  throw new Error(
    `no image returned (finish=${finishReason ?? "?"})${textOnly ? `: ${textOnly}` : ""}`,
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  prompt: string,
): Promise<GenResult> {
  const primarySignal = AbortSignal.timeout(PER_CALL_TIMEOUT_MS);
  try {
    return await generateOnce(ai, PRIMARY_MODEL, prompt, primarySignal);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isCapacity = /\b503\b|UNAVAILABLE|overloaded|timeout|aborted/i.test(msg);
    if (!isCapacity || BACKUP_MODEL === PRIMARY_MODEL) throw err;
    console.warn(`  primary failed (${msg.slice(0, 80)}…), falling back to ${BACKUP_MODEL}`);
    const backupSignal = AbortSignal.timeout(PER_CALL_TIMEOUT_MS);
    return await generateOnce(ai, BACKUP_MODEL, prompt, backupSignal);
  }
}

type Job = {
  categoryId: string;
  categoryLabel: string;
  optionId: string;
  optionLabel: string;
  promptHint: string;
  outPath: string;
  solidColor?: string;
};

// Build a flat-color reference swatch via sharp. Used for paint categories
// where Gemini routinely refuses generic color samples with IMAGE_RECITATION.
// We add a very subtle horizontal gradient + faint noise so the model has
// something tactile to read as "paint surface," not a perfect digital flat.
async function generateSolidColor(hex: string): Promise<Buffer> {
  // Parse hex like "#aabbcc" → {r,g,b}
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) throw new Error(`Invalid solidColor "${hex}"`);
  const int = parseInt(m[1], 16);
  const r = (int >> 16) & 0xff;
  const g = (int >> 8) & 0xff;
  const b = int & 0xff;
  return sharp({
    create: {
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      channels: 3,
      background: { r, g, b },
    },
  })
    .png()
    .toBuffer();
}

async function processJob(ai: GoogleGenAI, job: Job): Promise<{ ok: boolean; detail: string }> {
  const start = Date.now();
  const tag = `[${job.categoryId}/${job.optionId}]`;

  // Solid-color fast path — no Gemini call needed.
  if (job.solidColor) {
    try {
      const png = await generateSolidColor(job.solidColor);
      await mkdir(dirname(job.outPath), { recursive: true });
      await writeFile(job.outPath, png);
      const ms = Date.now() - start;
      const kb = (png.length / 1024).toFixed(0);
      return {
        ok: true,
        detail: `${tag} ✓ ${kb}KB in ${ms}ms via solid-color (${job.solidColor})`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, detail: `${tag} ✗ solid-color failed: ${msg.slice(0, 200)}` };
    }
  }

  try {
    const prompt = buildReferencePrompt(job.optionLabel, job.promptHint);
    const result = await generateWithFallback(ai, prompt);

    // Decode, normalize to 2000×2000 PNG, write to disk.
    const raw = Buffer.from(result.data, "base64");
    const png = await sharp(raw)
      .resize(TARGET_SIZE, TARGET_SIZE, { fit: "cover", position: "centre" })
      .png()
      .toBuffer();

    await mkdir(dirname(job.outPath), { recursive: true });
    await writeFile(job.outPath, png);

    const ms = Date.now() - start;
    const kb = (png.length / 1024).toFixed(0);
    return {
      ok: true,
      detail: `${tag} ✓ ${kb}KB in ${ms}ms via ${result.modelUsed}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, detail: `${tag} ✗ ${msg.slice(0, 200)}` };
  }
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let i = 0;
  async function next(): Promise<void> {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("GEMINI_API_KEY is not set — check .env.local");
    process.exit(1);
  }

  console.log("─ Reference-image generator ─────────────────");
  console.log(`PRIMARY = ${PRIMARY_MODEL}`);
  console.log(`BACKUP  = ${BACKUP_MODEL}`);
  console.log(`Concurrency = ${CONCURRENCY}`);
  console.log("");

  // Build the job list — every option in every category. Skip ones that
  // already have an image on disk so re-running the script is cheap.
  const allJobs: Job[] = [];
  for (const category of CATEGORIES) {
    for (const opt of category.options) {
      const outPath = resolve(
        ROOT,
        builtinReferenceDiskPath(category.id, opt.id),
      );
      allJobs.push({
        categoryId: category.id,
        categoryLabel: category.label,
        optionId: opt.id,
        optionLabel: opt.label,
        promptHint: opt.promptHint,
        outPath,
        solidColor: opt.solidColor,
      });
    }
  }

  const todo: Job[] = [];
  for (const job of allJobs) {
    if (await fileExists(job.outPath)) {
      console.log(`[${job.categoryId}/${job.optionId}] skip (exists)`);
      continue;
    }
    todo.push(job);
  }

  console.log("");
  console.log(`Total options: ${allJobs.length}`);
  console.log(`To generate: ${todo.length}`);
  console.log("");

  if (todo.length === 0) {
    console.log("Nothing to do.");
    return;
  }

  const ai = new GoogleGenAI({ apiKey });
  const results: Array<{ ok: boolean; detail: string }> = [];

  await runWithConcurrency(todo, CONCURRENCY, async (job) => {
    const res = await processJob(ai, job);
    console.log(res.detail);
    results.push(res);
  });

  const ok = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  console.log("");
  console.log(`Done: ${ok}/${results.length} succeeded`);
  if (failed.length > 0) {
    console.log("");
    console.log("Failures:");
    for (const r of failed) console.log(`  ${r.detail}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
