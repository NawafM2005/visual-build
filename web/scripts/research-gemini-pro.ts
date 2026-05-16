// Research: is Gemini 3 Pro getting 503s because of our pipeline, or because
// it's globally overloaded? Vary one thing at a time and see what changes.
//
// Run:  npx tsx --env-file=.env.local scripts/research-gemini-pro.ts

import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const PRIMARY = "gemini-3-pro-image-preview";
const BACKUP = "gemini-3.1-flash-image-preview";

const PROBE_TIMEOUT_MS = 50_000;

type Outcome = {
  variant: string;
  model: string;
  ok: boolean;
  ms: number;
  inputBytes: number;
  promptLen: number;
  detail: string;
};

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms),
    ),
  ]);
}

async function probeOne(
  ai: GoogleGenAI,
  variant: string,
  model: string,
  prompt: string,
  imageBuffer: Buffer | null,
): Promise<Outcome> {
  const start = Date.now();
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: prompt },
  ];
  if (imageBuffer) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: imageBuffer.toString("base64"),
      },
    });
  }

  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
      }),
      PROBE_TIMEOUT_MS,
      variant,
    );
    const resParts = res.candidates?.[0]?.content?.parts ?? [];
    const hasImage = resParts.some((p) => p.inlineData?.data);
    const text = resParts.map((p) => p.text).filter(Boolean).join(" ").trim();
    const finish = res.candidates?.[0]?.finishReason ?? "?";
    return {
      variant,
      model,
      ok: hasImage || (imageBuffer ? false : text.length > 0),
      ms: Date.now() - start,
      inputBytes: imageBuffer?.length ?? 0,
      promptLen: prompt.length,
      detail: hasImage
        ? `image returned · finish=${finish}`
        : text.length > 0
        ? `text="${text.slice(0, 60)}" finish=${finish}`
        : `no output · finish=${finish}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const cleanMsg = msg
      .replace(/\{.*?\}/g, "{…}")
      .replace(/\s+/g, " ")
      .slice(0, 100);
    return {
      variant,
      model,
      ok: false,
      ms: Date.now() - start,
      inputBytes: imageBuffer?.length ?? 0,
      promptLen: prompt.length,
      detail: cleanMsg,
    };
  }
}

async function buildResizedJpeg(srcBuffer: Buffer, longSide: number): Promise<Buffer> {
  return sharp(srcBuffer)
    .resize({ width: longSide, height: longSide, fit: "inside" })
    .jpeg({ quality: 90 })
    .toBuffer();
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("GEMINI_API_KEY missing");
    process.exit(1);
  }
  const ai = new GoogleGenAI({ apiKey });

  const housePath = resolve(root, "scripts/test-house.jpg");
  const baseImage = await readFile(housePath);

  console.log("─ Gemini Pro behavior research ────────────────────────────");
  console.log(`PRIMARY = ${PRIMARY}`);
  console.log(`BACKUP  = ${BACKUP}`);
  console.log("Per-probe timeout = 50s. Each probe is independent.\n");

  // Build inputs we'll vary.
  const tinyImage = await buildResizedJpeg(baseImage, 256);
  const mediumImage = await buildResizedJpeg(baseImage, 1024);
  const largeImage = await buildResizedJpeg(baseImage, 2560); // matches our cleanup upscale target

  const shortPrompt = "Repaint this house with a black metal roof.";
  // A representative slice of our real cleanup prompt
  const longPrompt = `Treat the attached image as a low-quality reference photo. Your job is to FULLY REPAINT the same scene as a brand-new, professionally-shot high-resolution photograph of the primary house — not a touch-up, not a filter, a complete re-render. Render every pixel from scratch at the full canvas resolution you are given. Use the reference only to determine: which house is the subject, its overall geometry, its materials and colors, the position of windows and doors, the layout of the front yard, and the lighting direction. REMOVE all foliage. REFRAME so the primary house is the subject. UPSCALE every surface. KEEP photorealistic. Preserve vehicles, mailboxes, fences, the Google watermark.`;

  const probes: Array<{ name: string; model: string; prompt: string; image: Buffer | null }> = [
    // A. Baseline — text only on Pro vs Flash (no image at all)
    { name: "A1 · text only short prompt", model: PRIMARY, prompt: "Say 'ok'.", image: null },
    { name: "A2 · text only short prompt", model: BACKUP, prompt: "Say 'ok'.", image: null },

    // B. Tiny image (256px) + short prompt — minimal multimodal request
    { name: "B1 · 256px + short prompt", model: PRIMARY, prompt: shortPrompt, image: tinyImage },
    { name: "B2 · 256px + short prompt", model: BACKUP, prompt: shortPrompt, image: tinyImage },

    // C. Medium image (1024px) + short prompt
    { name: "C1 · 1024px + short prompt", model: PRIMARY, prompt: shortPrompt, image: mediumImage },
    { name: "C2 · 1024px + short prompt", model: BACKUP, prompt: shortPrompt, image: mediumImage },

    // D. Large image (2560px, our cleanup size) + short prompt
    { name: "D1 · 2560px + short prompt", model: PRIMARY, prompt: shortPrompt, image: largeImage },
    { name: "D2 · 2560px + short prompt", model: BACKUP, prompt: shortPrompt, image: largeImage },

    // E. Tiny image + long prompt — isolate prompt-length effect
    { name: "E1 · 256px + LONG prompt", model: PRIMARY, prompt: longPrompt, image: tinyImage },
    { name: "E2 · 256px + LONG prompt", model: BACKUP, prompt: longPrompt, image: tinyImage },

    // F. Large image + long prompt — exactly mimics our cleanup pipeline
    { name: "F1 · 2560px + LONG prompt (cleanup-shape)", model: PRIMARY, prompt: longPrompt, image: largeImage },
    { name: "F2 · 2560px + LONG prompt (cleanup-shape)", model: BACKUP, prompt: longPrompt, image: largeImage },
  ];

  const results: Outcome[] = [];
  for (const p of probes) {
    process.stdout.write(`▶ ${p.name.padEnd(50)} `);
    const r = await probeOne(ai, p.name, p.model, p.prompt, p.image);
    results.push(r);
    process.stdout.write(
      `${r.ok ? "✓" : "✗"} ${String(r.ms).padStart(5)}ms · ${(r.inputBytes / 1024).toFixed(0)}KB · prompt=${r.promptLen} · ${r.detail}\n`,
    );
    // small gap between probes so we're not rate-limit-spammy
    await new Promise((r) => setTimeout(r, 1500));
  }

  // ── Conclusions ──
  console.log("\n─ Conclusions ─────────────────────────────────────────────");
  const proSuccess = results.filter((r) => r.model === PRIMARY && r.ok);
  const proFail = results.filter((r) => r.model === PRIMARY && !r.ok);
  const flashSuccess = results.filter((r) => r.model === BACKUP && r.ok);
  const flashFail = results.filter((r) => r.model === BACKUP && !r.ok);

  console.log(`Pro:    ${proSuccess.length}/${proSuccess.length + proFail.length} succeeded`);
  console.log(`Flash:  ${flashSuccess.length}/${flashSuccess.length + flashFail.length} succeeded`);

  if (proSuccess.length === 0 && flashSuccess.length > 0) {
    console.log(
      "\n→ Pro is globally broken right now regardless of request shape. Not our pipeline — Google's capacity.",
    );
  } else if (proSuccess.length > 0 && proFail.length > 0) {
    console.log("\n→ Pro is partially responsive. Look at which request shapes failed:");
    for (const f of proFail) {
      console.log(`   ✗ ${f.variant}`);
    }
    console.log("And which succeeded:");
    for (const s of proSuccess) {
      console.log(`   ✓ ${s.variant} (${s.ms}ms)`);
    }
  } else if (proSuccess.length === results.filter((r) => r.model === PRIMARY).length) {
    console.log("\n→ Pro is healthy on every variant. Issue must be elsewhere.");
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
