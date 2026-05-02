import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateEdit } from "@/lib/gemini";
import { getOption, type CategoryId } from "@/lib/categories";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_CATEGORIES = new Set<string>(["roof", "driveway"]);
const MAX_TRIES = 2;
const COOKIE_NAME = "vb_try_count";

export async function POST(req: Request) {
  // ── Cookie rate limit ──────────────────────────────────────────────────────
  const cookieStore = await cookies();
  const countRaw = cookieStore.get(COOKIE_NAME)?.value ?? "0";
  const count = Math.max(0, parseInt(countRaw, 10) || 0);

  if (count >= MAX_TRIES) {
    return NextResponse.json({ error: "limit_reached" }, { status: 429 });
  }

  // ── Parse form ─────────────────────────────────────────────────────────────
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

  // ── Call Gemini ────────────────────────────────────────────────────────────
  let result;
  try {
    result = await generateEdit({
      userImageBuffer: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      categoryId: categoryId as CategoryId,
      optionId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    console.error("[/api/try] gemini error:", msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  // ── Return image + increment cookie ────────────────────────────────────────
  return new NextResponse(result.imageBuffer.buffer as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Set-Cookie": `${COOKIE_NAME}=${count + 1}; Max-Age=86400; Path=/; SameSite=Lax`,
    },
  });
}
