import { NextResponse } from "next/server";
import sharp from "sharp";
import { cleanupHousePhoto } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCachedSignedUrl } from "@/lib/db/signed-url-cache";
import { getMonthlyGenerationCount } from "@/lib/db/queries";
import { PLAN } from "@/lib/pricing";
import { hasActiveAccess } from "@/lib/billing";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const SIGNED_URL_TTL = 3600;

function projectName() {
  return new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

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

  // Admin with no business: auto-create a persistent "Admin" business on first use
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

  // ── Monthly cap (cleanup counts; search/geocode does not) ──────────────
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

  // ── Parse form ──────────────────────────────────────────────────────────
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

  // ── Resolve source bytes ────────────────────────────────────────────────
  let inputBuffer: Buffer;
  let projectId: string;
  let originalPath: string;
  let isNewProject: boolean;

  if (hasProjectId) {
    // Replace mode: download the project's current original to feed Gemini.
    const { data: project } = await supabase
      .from("projects")
      .select("id, original_image_path")
      .eq("id", projectIdRaw)
      .eq("business_id", businessId)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    projectId = project.id;
    originalPath = project.original_image_path;

    const { data: fileData, error: downloadErr } = await admin.storage
      .from("house-photos")
      .download(originalPath);

    if (downloadErr || !fileData) {
      return NextResponse.json({ error: "Failed to load original photo" }, { status: 502 });
    }

    inputBuffer = Buffer.from(await fileData.arrayBuffer());
    isNewProject = false;
  } else {
    // New project: validate the upload.
    const file = image as File;
    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 10 MB" }, { status: 400 });
    }

    inputBuffer = Buffer.from(await file.arrayBuffer());

    // Create the project row up front so we know the id for the storage path.
    const { data: newProject, error: insertErr } = await supabase
      .from("projects")
      .insert({
        business_id: businessId,
        created_by: user.id,
        name: projectName(),
        original_image_path: "pending",
      })
      .select("id")
      .single();

    if (insertErr || !newProject) {
      return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
    }

    projectId = newProject.id;
    originalPath = `${businessId}/${projectId}.jpg`;
    isNewProject = true;
  }

  // ── Call Gemini ─────────────────────────────────────────────────────────
  // Deadline signal: aborts on client disconnect OR after 110s (10s below
  // maxDuration so we get to return a structured error before Vercel kills us).
  const geminiSignal = AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]);

  let cleanedJpeg: Buffer;
  let usedBackupModel = false;
  try {
    const result = await cleanupHousePhoto(inputBuffer, "image/jpeg", geminiSignal);
    usedBackupModel = result.usedBackupModel === true;
    cleanedJpeg =
      result.mimeType === "image/jpeg"
        ? result.imageBuffer
        : await sharp(result.imageBuffer).jpeg({ quality: 92 }).toBuffer();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cleanup failed";
    console.error("[/api/preprocess-image] gemini error:", message);

    // Roll back the placeholder project row on new-project failures so the
    // user doesn't see orphaned "pending" rows in their project list.
    if (isNewProject) {
      await supabase.from("projects").delete().eq("id", projectId);
    }

    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error:
            "Cleanup took too long. The image model may be overloaded — try again in a moment.",
          code: "MODEL_TIMEOUT",
        },
        { status: 504 },
      );
    }
    if (/\b503\b|UNAVAILABLE|overloaded/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "The image model is temporarily overloaded. Try again in a moment.",
          code: "MODEL_UNAVAILABLE",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: message }, { status: 502 });
  }

  // ── Upload + persist ────────────────────────────────────────────────────
  const { error: uploadErr } = await admin.storage
    .from("house-photos")
    .upload(originalPath, cleanedJpeg, {
      contentType: "image/jpeg",
      upsert: !isNewProject,
    });

  if (uploadErr) {
    if (isNewProject) {
      await supabase.from("projects").delete().eq("id", projectId);
    }
    return NextResponse.json({ error: "Failed to save cleaned photo" }, { status: 502 });
  }

  if (!isNewProject) {
    invalidateCachedSignedUrl("house-photos", originalPath);
  }

  if (isNewProject) {
    await supabase
      .from("projects")
      .update({ original_image_path: originalPath })
      .eq("id", projectId);
  }

  // ── Bump tamper-proof monthly counter ───────────────────────────────────
  const { error: incErr } = await admin.rpc("increment_monthly_usage", {
    p_business_id: businessId,
    p_user_id: user.id,
  });
  if (incErr) {
    console.error("[/api/preprocess-image] increment_monthly_usage failed:", incErr);
  }

  // ── Sign URL + respond ──────────────────────────────────────────────────
  const { data: signed } = await admin.storage
    .from("house-photos")
    .createSignedUrl(originalPath, SIGNED_URL_TTL);

  let resolvedName = "";
  if (isNewProject) {
    const { data: proj } = await supabase
      .from("projects")
      .select("name")
      .eq("id", projectId)
      .single();
    resolvedName = proj?.name ?? projectName();
  } else {
    const { data: proj } = await supabase
      .from("projects")
      .select("name")
      .eq("id", projectId)
      .single();
    resolvedName = proj?.name ?? "";
  }

  return NextResponse.json({
    projectId,
    projectName: resolvedName,
    isNewProject,
    originalUrl: signed?.signedUrl ?? "",
    usedBackupModel,
  });
}
