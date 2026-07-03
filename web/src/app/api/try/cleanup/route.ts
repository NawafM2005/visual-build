// Anonymous photo-cleanup endpoint for the public /try page. Shares the
// vb_try_count cookie with /api/try, so cleanup + generation collectively
// drain a single 3-action budget per visitor.
//
// No DB writes. No Supabase auth. Just runs Gemini and returns a data URL.

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cleanupHousePhoto } from "@/lib/gemini";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const MAX_TRIES = 3;
const COOKIE_NAME = "vb_try_count";

// Shares the paid-Gemini per-IP budget with /api/try (same key + limits).
const AI_IP_LIMIT = 30;
const AI_IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: Request) {
  const rl = rateLimit(`try-ai:${clientIp(req)}`, AI_IP_LIMIT, AI_IP_WINDOW_MS);
  if (!rl.ok) return tooManyRequests(rl.retryAfterSeconds);

  const cookieStore = await cookies();
  const countRaw = cookieStore.get(COOKIE_NAME)?.value ?? "0";
  const count = Math.max(0, parseInt(countRaw, 10) || 0);

  if (count >= MAX_TRIES) {
    return NextResponse.json({ error: "limit_reached" }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = form.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "image is required" }, { status: 400 });
  }
  if (!ALLOWED_MIMES.has(file.type)) {
    return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image must be under 10 MB" }, { status: 400 });
  }

  const geminiSignal = AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]);

  let result;
  try {
    result = await cleanupHousePhoto(
      Buffer.from(await file.arrayBuffer()),
      file.type,
      geminiSignal,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cleanup failed";
    console.error("[/api/try/cleanup] gemini error:", message);

    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error: "Cleanup took too long. The image model may be overloaded — try again in a moment.",
          code: "MODEL_TIMEOUT",
        },
        { status: 504 },
      );
    }
    if (/\b503\b|UNAVAILABLE|overloaded/i.test(message)) {
      return NextResponse.json(
        {
          error: "The image model is temporarily overloaded. Try again in a moment.",
          code: "MODEL_UNAVAILABLE",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const dataUrl = `data:${result.mimeType};base64,${result.imageBuffer.toString("base64")}`;

  return NextResponse.json(
    {
      cleanedDataUrl: dataUrl,
      usedBackupModel: result.usedBackupModel === true,
    },
    {
      status: 200,
      headers: {
        "Set-Cookie": `${COOKIE_NAME}=${count + 1}; Max-Age=86400; Path=/; SameSite=Lax`,
      },
    },
  );
}
