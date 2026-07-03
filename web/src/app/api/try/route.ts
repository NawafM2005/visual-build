import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateEdit } from "@/lib/gemini";
import { CATEGORIES, getOption, type CategoryId } from "@/lib/categories";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_CATEGORIES = new Set<string>(CATEGORIES.map((c) => c.id));
const MAX_TRIES = 3;
const COOKIE_NAME = "vb_try_count";

// Per-IP ceiling shared with /api/try/cleanup (both hit the paid Gemini model).
// Sits above the 3-per-browser cookie budget so honest NAT'd offices aren't
// blocked, but a cookie-stripping loop can't run unbounded. See lib/rate-limit.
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

  const categoryId = form.get("categoryId");
  const optionId = form.get("optionId");

  if (typeof categoryId !== "string" || !ALLOWED_CATEGORIES.has(categoryId)) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
  }
  if (typeof optionId !== "string" || !getOption(categoryId as CategoryId, optionId)) {
    return NextResponse.json({ error: "Invalid optionId" }, { status: 400 });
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
    result = await generateEdit({
      signal: geminiSignal,
      userImageBuffer: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      categoryId: categoryId as CategoryId,
      optionId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    console.error("[/api/try] gemini error:", msg);
    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error: "The image model didn't respond in time. Try again in a moment.",
          code: "MODEL_TIMEOUT",
        },
        { status: 504 },
      );
    }
    if (/\b503\b|UNAVAILABLE|overloaded/i.test(msg)) {
      return NextResponse.json(
        {
          error: "The image model is temporarily overloaded. Try again in a moment.",
          code: "MODEL_UNAVAILABLE",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const dataUrl = `data:${result.mimeType};base64,${result.imageBuffer.toString("base64")}`;

  return NextResponse.json(
    {
      outputDataUrl: dataUrl,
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
