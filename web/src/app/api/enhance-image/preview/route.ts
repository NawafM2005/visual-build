// Authenticated "Enhance Quality" preview endpoint. Mirrors
// /api/preprocess-image/preview exactly, but calls enhancePhoto instead of
// cleanupHousePhoto. The commit step reuses /api/preprocess-image/commit
// since it's content-agnostic (it just uploads the user's chosen JPEG).
import { NextResponse } from "next/server";
import sharp from "sharp";
import { enhancePhoto } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMonthlyGenerationCount } from "@/lib/db/queries";
import { PLAN } from "@/lib/pricing";
import { hasActiveAccess } from "@/lib/billing";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const SIGNED_URL_TTL = 3600;

export async function POST(req: Request) {
  // ── Auth ────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = !!(process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL);

  let { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id, businesses(monthly_generation_cap, subscription_status, trial_ends_at)")
    .eq("user_id", user.id)
    .single();

  if (!bizUser && !isAdmin) {
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
  }

  if (!bizUser && isAdmin) {
    const adminClient = createAdminClient();
    const { data: existingBiz } = await adminClient
      .from("businesses")
      .select("id")
      .eq("name", "__admin__")
      .single();

    let adminBizId: string;
    if (existingBiz) {
      adminBizId = existingBiz.id;
    } else {
      const { data: newBiz } = await adminClient
        .from("businesses")
        .insert({ name: "__admin__", monthly_generation_cap: 999999 })
        .select("id")
        .single();
      if (!newBiz) return NextResponse.json({ error: "Failed to create admin business" }, { status: 500 });
      adminBizId = newBiz.id;
    }

    await adminClient
      .from("business_users")
      .upsert({ user_id: user.id, business_id: adminBizId, role: "owner" }, { onConflict: "user_id,business_id" });

    const { data: refreshed } = await supabase
      .from("business_users")
      .select("business_id, businesses(monthly_generation_cap, subscription_status, trial_ends_at)")
      .eq("user_id", user.id)
      .single();
    bizUser = refreshed;
  }

  const businessId = bizUser!.business_id;
  const biz = bizUser
    ? ((Array.isArray(bizUser.businesses) ? bizUser.businesses[0] : bizUser.businesses) as
        | { monthly_generation_cap: number; subscription_status: string; trial_ends_at: string }
        | null
        | undefined)
    : null;
  const cap = biz?.monthly_generation_cap ?? PLAN.fairUseCap;

  // ── Trial / subscription gate (skipped for admin; fails closed) ─────────
  if (!isAdmin && (!biz || !hasActiveAccess(biz))) {
    return NextResponse.json(
      {
        error: "Your free trial has ended — upgrade to keep generating.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 402 },
    );
  }

  // Cap check before we burn a Gemini call.
  if (!isAdmin && businessId) {
    const usedThisMonth = await getMonthlyGenerationCount(businessId);
    if (usedThisMonth >= cap) {
      const nextMonth = new Date();
      nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
      nextMonth.setUTCDate(1);
      const resetDate = nextMonth.toLocaleDateString("en-US", { month: "long", day: "numeric" });
      return NextResponse.json(
        { error: `You've hit this month's fair-use limit. It resets ${resetDate} — reach out and we'll raise it.` },
        { status: 402 },
      );
    }
  }

  const admin = createAdminClient();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const projectIdRaw = form.get("projectId");
  const image = form.get("image");
  const hasProjectId = typeof projectIdRaw === "string" && projectIdRaw.trim() !== "";
  const hasImage = image instanceof File;

  if (hasProjectId === hasImage) {
    return NextResponse.json(
      { error: "Provide either an image or a projectId, not both" },
      { status: 400 },
    );
  }

  // Resolve source bytes + the URL we'll show as the "before" in the preview.
  let inputBuffer: Buffer;
  let beforeUrl: string | null = null;

  if (hasProjectId) {
    const { data: project } = await supabase
      .from("projects")
      .select("id, original_image_path")
      .eq("id", projectIdRaw)
      .eq("business_id", businessId)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { data: fileData, error: downloadErr } = await admin.storage
      .from("house-photos")
      .download(project.original_image_path);

    if (downloadErr || !fileData) {
      return NextResponse.json({ error: "Failed to load original photo" }, { status: 502 });
    }

    inputBuffer = Buffer.from(await fileData.arrayBuffer());

    const { data: signed } = await admin.storage
      .from("house-photos")
      .createSignedUrl(project.original_image_path, SIGNED_URL_TTL);
    beforeUrl = signed?.signedUrl ?? null;
  } else {
    const file = image as File;
    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 10 MB" }, { status: 400 });
    }

    inputBuffer = Buffer.from(await file.arrayBuffer());
  }

  const geminiSignal = AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]);

  let enhancedJpeg: Buffer;
  let usedBackupModel = false;
  try {
    const result = await enhancePhoto(inputBuffer, "image/jpeg", geminiSignal);
    usedBackupModel = result.usedBackupModel === true;
    enhancedJpeg =
      result.mimeType === "image/jpeg"
        ? result.imageBuffer
        : await sharp(result.imageBuffer).jpeg({ quality: 92 }).toBuffer();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Enhance failed";
    console.error("[/api/enhance-image/preview] gemini error:", message);

    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error: "Enhance took too long. The image model may be overloaded — try again in a moment.",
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

  // Bump usage now that the Gemini call succeeded.
  const { error: incErr } = await admin.rpc("increment_monthly_usage", {
    p_business_id: businessId,
    p_user_id: user.id,
  });
  if (incErr) {
    console.error("[/api/enhance-image/preview] increment_monthly_usage failed:", incErr);
  }

  return NextResponse.json({
    enhancedDataUrl: `data:image/jpeg;base64,${enhancedJpeg.toString("base64")}`,
    beforeUrl,
    usedBackupModel,
  });
}
