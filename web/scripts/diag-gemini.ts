// Quick diagnostic for the Gemini image API.
// Prints which models the app is configured to use, then runs three timed
// probes — text-only ping, primary-model image edit, backup-model image edit —
// so we can see whether the slow / failing requests are an API outage,
// model overload, or our own deadline plumbing.
//
// Run:  npx tsx --env-file=.env.local scripts/diag-gemini.ts

import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { generateEdit, cleanupHousePhoto } from "../src/lib/gemini";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const PRIMARY =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";
const BACKUP =
  process.env.GEMINI_BACKUP_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image-preview";

type ProbeResult = {
  name: string;
  ok: boolean;
  ms: number;
  detail: string;
};

const PROBE_TIMEOUT_MS = 60_000;

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms),
    ),
  ]);
}

function ms(start: number) {
  return Date.now() - start;
}

async function probeTextPing(ai: GoogleGenAI, model: string): Promise<ProbeResult> {
  const start = Date.now();
  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: "Say 'ok' and nothing else." }] }],
      }),
      PROBE_TIMEOUT_MS,
      `text ping (${model})`,
    );
    const text =
      res.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join(" ").trim() ?? "";
    const finish = res.candidates?.[0]?.finishReason ?? "?";
    return {
      name: `text ping → ${model}`,
      ok: text.length > 0,
      ms: ms(start),
      detail: text.length > 0 ? `text="${text.slice(0, 40)}" finish=${finish}` : `no text · finish=${finish}`,
    };
  } catch (err) {
    return {
      name: `text ping → ${model}`,
      ok: false,
      ms: ms(start),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function probeImageEdit(
  ai: GoogleGenAI,
  model: string,
  imageBuffer: Buffer,
): Promise<ProbeResult> {
  const start = Date.now();
  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Return the same photo with no changes. Output format: image. Do not narrate.",
              },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: imageBuffer.toString("base64"),
                },
              },
            ],
          },
        ],
      }),
      PROBE_TIMEOUT_MS,
      `image edit (${model})`,
    );
    const parts = res.candidates?.[0]?.content?.parts ?? [];
    const imgPart = parts.find((p) => p.inlineData?.data);
    const finish = res.candidates?.[0]?.finishReason ?? "?";
    const text = parts.map((p) => p.text).filter(Boolean).join(" ").trim();
    if (imgPart?.inlineData?.data) {
      const bytes = Buffer.from(imgPart.inlineData.data, "base64").length;
      return {
        name: `image edit → ${model}`,
        ok: true,
        ms: ms(start),
        detail: `image=${(bytes / 1024).toFixed(0)}KB finish=${finish}`,
      };
    }
    return {
      name: `image edit → ${model}`,
      ok: false,
      ms: ms(start),
      detail: `no image returned · finish=${finish}${text ? ` · text="${text.slice(0, 60)}"` : ""}`,
    };
  } catch (err) {
    return {
      name: `image edit → ${model}`,
      ok: false,
      ms: ms(start),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

// Pipeline-level probe — calls our actual generateEdit() which uses
// generateContentWithFallback under the hood. Mimics the route's 110s
// AbortSignal so the same deadline plumbing applies.
async function probeGenerateEdit(imageBuffer: Buffer): Promise<ProbeResult> {
  const start = Date.now();
  const signal = AbortSignal.timeout(110_000);
  try {
    const out = await generateEdit({
      signal,
      userImageBuffer: imageBuffer,
      mimeType: "image/jpeg",
      categoryId: "roof",
      optionId: "charcoal-architectural",
    });
    return {
      name: `pipeline · generateEdit`,
      ok: true,
      ms: ms(start),
      detail: `image=${(out.imageBuffer.length / 1024).toFixed(0)}KB · usedBackup=${out.usedBackupModel === true}`,
    };
  } catch (err) {
    return {
      name: `pipeline · generateEdit`,
      ok: false,
      ms: ms(start),
      detail: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    };
  }
}

async function probeCleanup(imageBuffer: Buffer): Promise<ProbeResult> {
  const start = Date.now();
  const signal = AbortSignal.timeout(110_000);
  try {
    const out = await cleanupHousePhoto(imageBuffer, "image/jpeg", signal);
    return {
      name: `pipeline · cleanupHousePhoto`,
      ok: true,
      ms: ms(start),
      detail: `image=${(out.imageBuffer.length / 1024).toFixed(0)}KB · usedBackup=${out.usedBackupModel === true}`,
    };
  } catch (err) {
    return {
      name: `pipeline · cleanupHousePhoto`,
      ok: false,
      ms: ms(start),
      detail: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    };
  }
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("GEMINI_API_KEY missing — check .env.local");
    process.exit(1);
  }

  console.log("─ Gemini diagnostic ────────────────────────");
  console.log(`PRIMARY = ${PRIMARY}`);
  console.log(`BACKUP  = ${BACKUP}`);
  console.log(`API key length = ${apiKey.length} (last4=…${apiKey.slice(-4)})`);
  console.log(`Per-probe timeout = ${PROBE_TIMEOUT_MS / 1000}s`);
  console.log("");

  const ai = new GoogleGenAI({ apiKey });
  const housePath = resolve(root, "scripts/test-house.jpg");
  const imageBuffer = await readFile(housePath);
  console.log(`test image = ${(imageBuffer.length / 1024).toFixed(0)}KB ${housePath}`);
  console.log("");

  const results: ProbeResult[] = [];

  console.log("Probing text ping (primary)…");
  results.push(await probeTextPing(ai, PRIMARY));

  console.log("Probing image edit (primary)…");
  results.push(await probeImageEdit(ai, PRIMARY, imageBuffer));

  console.log("Probing image edit (backup)…");
  results.push(await probeImageEdit(ai, BACKUP, imageBuffer));

  // ── Pipeline-level probes — exercise our actual route handlers' helpers,
  // so we see whether 45s primary timeout + Pro→Flash fallback works as
  // designed. These run against the route's 110s deadline (we mimic it here).
  console.log("Probing pipeline: generateEdit(roof/charcoal-architectural)…");
  results.push(await probeGenerateEdit(imageBuffer));

  console.log("Probing pipeline: cleanupHousePhoto…");
  results.push(await probeCleanup(imageBuffer));

  console.log("\n─ Results ──────────────────────────────────");
  for (const r of results) {
    const icon = r.ok ? "✓" : "✗";
    console.log(`${icon} ${r.name.padEnd(50)} ${String(r.ms).padStart(6)}ms  ${r.detail}`);
  }

  const allOk = results.every((r) => r.ok);
  console.log("");
  if (allOk) {
    console.log("All probes passed. API is healthy.");
  } else {
    console.log("At least one probe failed. See details above.");
  }
  process.exit(allOk ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
