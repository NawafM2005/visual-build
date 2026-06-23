import { NextResponse } from "next/server";
import sharp from "sharp";
import { generateEdit } from "@/lib/gemini";
import { CATEGORIES, getOption, type CategoryId } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMonthlyGenerationCount } from "@/lib/db/queries";
import { PLAN } from "@/lib/pricing";
import { hasActiveAccess } from "@/lib/billing";

export const runtime = "nodejs";
export const maxDuration = 120;

const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const SIGNED_URL_TTL = 3600;

function isCategoryId(v: string): v is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(v);
}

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

    // Link admin user to this business
    await adminClient
      .from("business_users")
      .upsert({ user_id: user.id, business_id: adminBizId, role: "owner" }, { onConflict: "user_id,business_id" });

    // Re-fetch so the rest of the route works normally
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

  // ── Monthly cap (skipped for admin) ─────────────────────────────────────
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

  const categoryIdRaw = form.get("categoryId");
  const customCategoryIdRaw = form.get("customCategoryId");
  const optionId = form.get("optionId");
  const customOptionId = form.get("customOptionId");
  const customPromptTextRaw = form.get("customPromptText");
  const customRefImage = form.get("customRefImage");

  const isBuiltInCategory =
    typeof categoryIdRaw === "string" && isCategoryId(categoryIdRaw);
  const isCustomCategory =
    typeof customCategoryIdRaw === "string" && customCategoryIdRaw.trim() !== "";
  const hasFreeformText =
    typeof customPromptTextRaw === "string" && customPromptTextRaw.trim() !== "";

  // Three valid modes:
  //   1) built-in categoryId
  //   2) customCategoryId
  //   3) freeform — no category at all, just customPromptText
  // Exactly one of the category modes must be set, OR neither when freeform.
  if (isBuiltInCategory && isCustomCategory) {
    return NextResponse.json(
      { error: "Provide either categoryId or customCategoryId, not both" },
      { status: 400 },
    );
  }
  if (!isBuiltInCategory && !isCustomCategory && !hasFreeformText) {
    return NextResponse.json(
      { error: "Provide a categoryId, customCategoryId, or customPromptText" },
      { status: 400 },
    );
  }

  // For built-in we keep using the typed CategoryId; for custom we still need
  // a string fallback for any per-category code paths (Gemini uses it only as
  // a label; the prompt builder picks based on customCategoryPrompt).
  const categoryId = (isBuiltInCategory ? categoryIdRaw : "custom") as CategoryId;

  // Look up the custom category row early so its scope hints are available
  // for the Gemini call below.
  let customCategoryPromptArgs:
    | { targetDescription: string; preserveHints: string; categoryLabel: string }
    | undefined;

  if (isCustomCategory) {
    const { data: cc } = await supabase
      .from("custom_categories")
      .select("id, label, target_description, preserve_hints, is_active")
      .eq("id", customCategoryIdRaw)
      .eq("business_id", businessId)
      .eq("is_active", true)
      .single();
    if (!cc) {
      return NextResponse.json({ error: "Custom category not found" }, { status: 404 });
    }
    customCategoryPromptArgs = {
      targetDescription: cc.target_description as string,
      preserveHints: cc.preserve_hints as string,
      categoryLabel: cc.label as string,
    };
  }

  const isCustom = typeof customOptionId === "string" && customOptionId.trim() !== "";
  const isBuiltIn = typeof optionId === "string" && optionId.trim() !== "";
  const isFreeform = hasFreeformText;

  // Exactly one option-mode must be selected.
  const modeCount = [isCustom, isBuiltIn, isFreeform].filter(Boolean).length;
  if (modeCount !== 1) {
    return NextResponse.json(
      { error: "Provide exactly one of optionId, customOptionId, or customPromptText" },
      { status: 400 },
    );
  }

  // Freeform requires no category fields.
  if (isFreeform && (isBuiltInCategory || isCustomCategory)) {
    return NextResponse.json(
      { error: "customPromptText is its own mode — do not also send a category" },
      { status: 400 },
    );
  }
  // Option modes require a category.
  if ((isBuiltIn || isCustom) && !isBuiltInCategory && !isCustomCategory) {
    return NextResponse.json(
      { error: "Selecting an option requires a category" },
      { status: 400 },
    );
  }

  // Built-in options are tied to built-in categories.
  if (isBuiltIn) {
    if (!isBuiltInCategory) {
      return NextResponse.json(
        { error: "optionId requires a built-in categoryId" },
        { status: 400 },
      );
    }
    if (!getOption(categoryId, optionId as string)) {
      return NextResponse.json({ error: "Invalid optionId" }, { status: 400 });
    }
  }

  // Validate freeform prompt text + optional reference image.
  let freeformPromptHint: string | undefined;
  let freeformRefBuffer: Buffer | undefined;
  let freeformRefMime: string | undefined;

  if (isFreeform) {
    const text = (customPromptTextRaw as string).trim();
    if (text.length < 8 || text.length > 600) {
      return NextResponse.json(
        { error: "Custom prompt must be 8–600 characters" },
        { status: 400 },
      );
    }
    freeformPromptHint = text;

    if (customRefImage instanceof File && customRefImage.size > 0) {
      if (!ALLOWED_MIMES.has(customRefImage.type)) {
        return NextResponse.json({ error: "Reference image must be JPEG or PNG" }, { status: 400 });
      }
      if (customRefImage.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "Reference image must be under 5 MB" }, { status: 400 });
      }
      freeformRefBuffer = Buffer.from(await customRefImage.arrayBuffer());
      freeformRefMime = customRefImage.type;
    }
  }

  // For custom options: look up the DB row and download the reference image
  let customRefBuffer: Buffer | undefined;
  let customRefMime: string | undefined;
  let customPromptHint: string | undefined;

  if (isCustom) {
    const { data: customOpt } = await supabase
      .from("custom_options")
      .select("id, business_id, category_id, custom_category_id, description, reference_image_path, is_active")
      .eq("id", customOptionId)
      .eq("business_id", businessId)
      .eq("is_active", true)
      .single();

    if (!customOpt) {
      return NextResponse.json({ error: "Custom option not found" }, { status: 404 });
    }

    // Tenant safety: built-in custom options must match the requested built-in
    // category; custom-category options must match the requested custom category.
    if (isBuiltInCategory && customOpt.category_id !== categoryId) {
      return NextResponse.json({ error: "Custom option does not belong to this category" }, { status: 400 });
    }
    if (isCustomCategory && customOpt.custom_category_id !== customCategoryIdRaw) {
      return NextResponse.json({ error: "Custom option does not belong to this category" }, { status: 400 });
    }

    const { data: refFile, error: refErr } = await admin.storage
      .from("custom-references")
      .download(customOpt.reference_image_path);

    if (refErr || !refFile) {
      return NextResponse.json({ error: "Failed to load custom reference image" }, { status: 502 });
    }

    customRefBuffer = Buffer.from(await refFile.arrayBuffer());
    customRefMime = refFile.type || "image/jpeg";
    customPromptHint = customOpt.description ?? (customCategoryPromptArgs?.categoryLabel ?? categoryId);
  }

  let userImageBuffer: Buffer;
  let userMimeType: string;
  let projectId: string;
  let originalPath: string;
  let isNewProject = false;

  const existingProjectId = form.get("projectId");

  if (typeof existingProjectId === "string" && existingProjectId.trim()) {
    // ── Existing project: download original from storage ─────────────────
    const { data: project } = await supabase
      .from("projects")
      .select("id, original_image_path")
      .eq("id", existingProjectId)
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

    userImageBuffer = Buffer.from(await fileData.arrayBuffer());
    userMimeType = fileData.type || "image/jpeg";
  } else {
    // ── New project: upload the provided image ───────────────────────────
    const file = form.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "image is required for new projects" }, { status: 400 });
    }
    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 10 MB" }, { status: 400 });
    }

    userImageBuffer = Buffer.from(await file.arrayBuffer());
    userMimeType = file.type;
    isNewProject = true;

    // Generate projectId and upload original
    const { data: newProject, error: insertErr } = await supabase
      .from("projects")
      .insert({
        business_id: businessId,
        created_by: user.id,
        name: projectName(),
        original_image_path: "pending", // updated after upload
      })
      .select("id")
      .single();

    if (insertErr || !newProject) {
      return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
    }

    projectId = newProject.id;
    originalPath = `${businessId}/${projectId}.jpg`;

    // Convert to JPEG for consistent storage
    const jpegOriginal = userMimeType === "image/jpeg"
      ? userImageBuffer
      : await sharp(userImageBuffer).jpeg({ quality: 92 }).toBuffer();

    const { error: uploadErr } = await admin.storage
      .from("house-photos")
      .upload(originalPath, jpegOriginal, { contentType: "image/jpeg", upsert: false });

    if (uploadErr) {
      await supabase.from("projects").delete().eq("id", projectId);
      return NextResponse.json({ error: "Failed to upload photo" }, { status: 502 });
    }

    // Update project with real path
    await supabase
      .from("projects")
      .update({ original_image_path: originalPath })
      .eq("id", projectId);
  }

  // ── Call Gemini ──────────────────────────────────────────────────────────
  // Deadline signal: abort after 110s (10s below maxDuration so we get to
  // return a structured error before Vercel kills the function).
  //
  // We intentionally do NOT abort on client disconnect (`req.signal`). Mobile
  // backgrounds the app — and drops the connection — while a generation is in
  // flight; tying the model call to the socket would throw that work away. By
  // letting it run to completion the generation/project rows + storage uploads
  // still persist, and the client picks the result up on its next refetch.
  const geminiSignal = AbortSignal.timeout(110_000);

  let result;
  try {
    result = await generateEdit({
      signal: geminiSignal,
      userImageBuffer,
      mimeType: userMimeType,
      categoryId: isBuiltInCategory || isCustomCategory ? categoryId : null,
      ...(customCategoryPromptArgs ? { customCategoryPrompt: customCategoryPromptArgs } : {}),
      ...(isCustom
        ? { customRefBuffer, customRefMime, customPromptHint }
        : isFreeform
        ? {
            freeformPromptHint,
            ...(freeformRefBuffer
              ? { customRefBuffer: freeformRefBuffer, customRefMime: freeformRefMime }
              : {}),
          }
        : { optionId: optionId as string }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    console.error("[/api/generate] gemini error:", msg);

    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error:
            "The image model didn't respond in time. It may be overloaded — try again in a moment.",
          code: "MODEL_TIMEOUT",
        },
        { status: 504 },
      );
    }
    if (/\b503\b|UNAVAILABLE|overloaded/i.test(msg)) {
      return NextResponse.json(
        {
          error:
            "The image model is temporarily overloaded. Try again in a moment.",
          code: "MODEL_UNAVAILABLE",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  // ── Upload output ────────────────────────────────────────────────────────
  const outputJpeg =
    result.mimeType === "image/jpeg"
      ? result.imageBuffer
      : await sharp(result.imageBuffer).jpeg({ quality: 92 }).toBuffer();

  // Insert generation row first to get the ID for the storage path
  const { data: newGen, error: genInsertErr } = await supabase
    .from("generations")
    .insert({
      project_id: projectId,
      business_id: businessId,
      created_by: user.id,
      category_id: isBuiltInCategory ? categoryId : null,
      custom_category_id: isCustomCategory ? (customCategoryIdRaw as string) : null,
      option_id: isBuiltIn ? (optionId as string) : null,
      custom_option_id: isCustom ? (customOptionId as string) : null,
      custom_prompt_text: isFreeform ? freeformPromptHint! : null,
      output_image_path: "pending",
    })
    .select("id")
    .single();

  if (genInsertErr) {
    console.error("[/api/generate] generation insert error:", genInsertErr);
  }

  if (genInsertErr || !newGen) {
    return NextResponse.json({ error: "Failed to save generation" }, { status: 500 });
  }

  const generationId = newGen.id;
  const outputPath = `${businessId}/${generationId}.jpg`;

  const { error: outputUploadErr } = await admin.storage
    .from("generations")
    .upload(outputPath, outputJpeg, {
      contentType: "image/jpeg",
      upsert: false,
      // Path includes the generation UUID; the file is immutable.
      cacheControl: "31536000",
    });

  if (outputUploadErr) {
    await supabase.from("generations").delete().eq("id", generationId);
    return NextResponse.json({ error: "Failed to save output image" }, { status: 502 });
  }

  await supabase
    .from("generations")
    .update({ output_image_path: outputPath })
    .eq("id", generationId);

  // ── Bump tamper-proof monthly counter ────────────────────────────────────
  // Decoupled from `generations` rows so deletes can't lower the count.
  const { error: incErr } = await admin.rpc("increment_monthly_usage", {
    p_business_id: businessId,
    p_user_id: user.id,
  });
  if (incErr) {
    console.error("[/api/generate] increment_monthly_usage failed:", incErr);
  }

  // ── Sign URLs ────────────────────────────────────────────────────────────
  const [{ data: origUrlData }, { data: outUrlData }] = await Promise.all([
    admin.storage.from("house-photos").createSignedUrl(originalPath, SIGNED_URL_TTL),
    admin.storage.from("generations").createSignedUrl(outputPath, SIGNED_URL_TTL),
  ]);

  // Fetch project name for newly created project
  let name = "";
  if (isNewProject) {
    const { data: proj } = await supabase
      .from("projects")
      .select("name")
      .eq("id", projectId)
      .single();
    name = proj?.name ?? projectName();
  }

  return NextResponse.json({
    projectId,
    projectName: name,
    generationId,
    isNewProject,
    originalUrl: origUrlData?.signedUrl ?? "",
    outputUrl: outUrlData?.signedUrl ?? "",
    usedBackupModel: result.usedBackupModel === true,
  });
}
