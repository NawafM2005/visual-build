// Vision-model surface-area estimator. Given a generation image and the
// category that was edited, asks a vision model to estimate how many square
// feet of that surface are visible. Returns a clamped number plus a
// confidence flag so callers can show a "rough estimate" indicator.
//
// Two-tier model fallback mirrors the image-edit pipeline's "Gemini first":
//   1. Gemini 2.5 Flash        (primary)  — fast and reliable for this task
//   2. OpenAI gpt-4o-mini      (fallback) — independent provider for outages
//
// Used by /api/estimate to feed the pricing engine. Cheap (~1–3s typical) and
// bounded by per-category sanity ranges so a hallucinated outlier never blows
// up the totals.

import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import type { CategoryId } from "./categories";
import { CATEGORIES } from "./categories";

const OPENAI_VISION_MODEL =
  process.env.OPENAI_VISION_MODEL?.trim() || "gpt-4o-mini";
const OPENAI_API_BASE =
  process.env.OPENAI_API_BASE?.trim() || "https://api.openai.com";
const GEMINI_VISION_MODEL =
  process.env.GEMINI_VISION_MODEL?.trim() || "gemini-2.5-flash";

const OPENAI_TIMEOUT_MS = 25_000;
const GEMINI_TIMEOUT_MS = 25_000;

// Vision models don't need full-resolution input for "how big is this
// surface" — downscaling cuts the JSON payload from megabytes to ~200KB,
// which avoids transient "fetch failed" errors on large requests and
// roughly halves vision-model latency.
const VISION_MAX_DIM = 1024;

// Sane low/high bounds per category, used to clamp the model's number into a
// realistic range. When the model returns a number outside this band we still
// clamp but mark the estimate as low-confidence so the UI can show a warning.
const AREA_BOUNDS: Partial<Record<CategoryId, { min: number; max: number; fallback: number }>> = {
  roof:                 { min: 500,  max: 5000, fallback: 1800 },
  driveway:             { min: 150,  max: 2500, fallback: 600 },
  "front-door":         { min: 18,   max: 60,   fallback: 21 },
  "garage-door":        { min: 60,   max: 320,  fallback: 144 },
  windows:              { min: 30,   max: 600,  fallback: 150 },
  siding:               { min: 800,  max: 5000, fallback: 2200 },
  "exterior-paint":     { min: 800,  max: 5000, fallback: 2200 },
  fence:                { min: 50,   max: 600,  fallback: 180 },
  walkway:              { min: 30,   max: 400,  fallback: 100 },
  shutters:             { min: 10,   max: 80,   fallback: 24 },
  pool:                 { min: 100,  max: 1200, fallback: 400 },
  patio:                { min: 80,   max: 1500, fallback: 320 },
  deck:                 { min: 80,   max: 1500, fallback: 280 },
  landscaping:          { min: 200,  max: 8000, fallback: 1500 },
  pergola:              { min: 60,   max: 600,  fallback: 144 },
  flooring:             { min: 80,   max: 3000, fallback: 350 },
  carpet:               { min: 80,   max: 800,  fallback: 180 },
  "interior-walls":     { min: 100,  max: 2500, fallback: 450 },
  stairs:               { min: 40,   max: 300,  fallback: 80 },
  "kitchen-cabinets":   { min: 10,   max: 60,   fallback: 22 }, // linear feet
  "kitchen-countertops":{ min: 20,   max: 120,  fallback: 45 },
};

export type AreaEstimate = {
  areaSqFt: number;
  confidence: "normal" | "low";
};

function targetDescriptionFor(categoryId: CategoryId): string {
  const c = CATEGORIES.find((cat) => cat.id === categoryId);
  if (!c) return categoryId;
  // Bespoke categories don't have a scope; fall back to label.
  if (c.scope?.targetDescription) return c.scope.targetDescription;
  return c.label.toLowerCase();
}

async function prepareVisionImage(
  buffer: Buffer,
): Promise<{ buffer: Buffer; mimeType: "image/jpeg" }> {
  const meta = await sharp(buffer).metadata();
  const longSide = Math.max(meta.width ?? 0, meta.height ?? 0);

  let pipeline = sharp(buffer);
  if (longSide > VISION_MAX_DIM) {
    pipeline = pipeline.resize({
      width: (meta.width ?? 0) >= (meta.height ?? 0) ? VISION_MAX_DIM : undefined,
      height: (meta.height ?? 0) > (meta.width ?? 0) ? VISION_MAX_DIM : undefined,
      fit: "inside",
    });
  }
  const out = await pipeline.jpeg({ quality: 80 }).toBuffer();
  return { buffer: out, mimeType: "image/jpeg" };
}

function buildPrompt(categoryId: CategoryId): string {
  const target = targetDescriptionFor(categoryId);
  return [
    `Look at this house photograph.`,
    `Estimate the total area in square feet of ${target} that is visible in the frame.`,
    `Use typical residential dimensions as a reference (e.g. a standard two-car garage door is about 16ft wide and 7ft tall = 112 sq ft; a typical residential roof footprint is 1500–2500 sq ft; a single front door is roughly 21 sq ft).`,
    `Reply with ONLY a single number representing square feet. No units. No commentary. No prose. If the surface is measured in linear feet (cabinets), reply with that number in linear feet.`,
  ].join(" ");
}

// ── OpenAI vision (primary) ─────────────────────────────────────────────
async function callOpenAIVision(
  outputImageBuffer: Buffer,
  mimeType: string,
  prompt: string,
  signal: AbortSignal,
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");

  const dataUrl = `data:${mimeType};base64,${outputImageBuffer.toString("base64")}`;
  const body = {
    model: OPENAI_VISION_MODEL,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    max_tokens: 30,
    temperature: 0,
  };

  const res = await fetch(`${OPENAI_API_BASE}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`OpenAI vision failed (HTTP ${res.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content?.trim() ?? "";
}

// ── Gemini vision (fallback) ────────────────────────────────────────────
async function callGeminiVision(
  outputImageBuffer: Buffer,
  mimeType: string,
  prompt: string,
  signal: AbortSignal,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: GEMINI_VISION_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              data: outputImageBuffer.toString("base64"),
              mimeType,
            },
          },
        ],
      },
    ],
    config: { abortSignal: signal },
  });
  return (
    response.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join(" ")
      .trim() ?? ""
  );
}

function chainSignal(base: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return base ? AbortSignal.any([base, timeout]) : timeout;
}

export async function estimateSurfaceAreaSqFt(
  outputImageBuffer: Buffer,
  _mimeType: string,
  categoryId: CategoryId,
  signal?: AbortSignal,
): Promise<AreaEstimate> {
  const bounds = AREA_BOUNDS[categoryId] ?? { min: 50, max: 3000, fallback: 400 };
  const prompt = buildPrompt(categoryId);

  // Downscale once and reuse the small JPEG for both providers.
  const { buffer: visionBuffer, mimeType: visionMime } =
    await prepareVisionImage(outputImageBuffer);

  let rawText = "";

  // Tier 1 — Gemini 2.5 Flash
  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      rawText = await callGeminiVision(
        visionBuffer,
        visionMime,
        prompt,
        chainSignal(signal, GEMINI_TIMEOUT_MS),
      );
      if (rawText) console.log(`[area-estimator] gemini ok (${categoryId})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`[area-estimator] gemini failed (${msg.slice(0, 160)}) → trying openai`);
    }
  }

  // Tier 2 — OpenAI fallback
  if (!rawText && process.env.OPENAI_API_KEY?.trim()) {
    try {
      rawText = await callOpenAIVision(
        visionBuffer,
        visionMime,
        prompt,
        chainSignal(signal, OPENAI_TIMEOUT_MS),
      );
      if (rawText) console.log(`[area-estimator] openai ok (${categoryId})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`[area-estimator] openai failed (${msg.slice(0, 160)}) — using fallback`);
    }
  }

  const num = parseFirstNumber(rawText);
  if (num == null) {
    return { areaSqFt: bounds.fallback, confidence: "low" };
  }

  if (num < bounds.min || num > bounds.max) {
    const clamped = Math.min(Math.max(num, bounds.min), bounds.max);
    return { areaSqFt: clamped, confidence: "low" };
  }
  return { areaSqFt: num, confidence: "normal" };
}

function parseFirstNumber(s: string): number | null {
  const m = /(-?\d+(?:\.\d+)?)/.exec(s);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}
