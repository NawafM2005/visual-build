import { NextResponse } from "next/server";
import sharp from "sharp";
import { generateEdit } from "@/lib/gemini";
import { CATEGORIES, getOption, type CategoryId } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMonthlyGenerationCount } from "@/lib/db/queries";

export const runtime = "nodejs";
export const maxDuration = 60;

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
    .select("business_id, businesses(monthly_generation_cap)")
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
      .select("business_id, businesses(monthly_generation_cap)")
      .eq("user_id", user.id)
      .single();
    bizUser = refreshed;
  }

  const businessId = bizUser!.business_id;
  const biz = bizUser
    ? ((Array.isArray(bizUser.businesses) ? bizUser.businesses[0] : bizUser.businesses) as
        | { monthly_generation_cap: number }
        | null
        | undefined)
    : null;
  const cap = biz?.monthly_generation_cap ?? 100;

  // ── Monthly cap (skipped for admin) ─────────────────────────────────────
  if (!isAdmin && businessId) {
    const usedThisMonth = await getMonthlyGenerationCount(businessId);
    if (usedThisMonth >= cap) {
      const nextMonth = new Date();
      nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
      nextMonth.setUTCDate(1);
      const resetDate = nextMonth.toLocaleDateString("en-US", { month: "long", day: "numeric" });
      return NextResponse.json(
        { error: `You've used all ${cap} generations this month. Resets ${resetDate}.` },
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

  const categoryId = form.get("categoryId");
  const optionId = form.get("optionId");
  const customOptionId = form.get("customOptionId");

  if (typeof categoryId !== "string" || !isCategoryId(categoryId)) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
  }

  const isCustom = typeof customOptionId === "string" && customOptionId.trim() !== "";
  const isBuiltIn = typeof optionId === "string" && optionId.trim() !== "";

  if (!isCustom && (!isBuiltIn || !getOption(categoryId, optionId as string))) {
    return NextResponse.json({ error: "Invalid optionId" }, { status: 400 });
  }

  // For custom options: look up the DB row and download the reference image
  let customRefBuffer: Buffer | undefined;
  let customRefMime: string | undefined;
  let customPromptHint: string | undefined;

  if (isCustom) {
    const { data: customOpt } = await supabase
      .from("custom_options")
      .select("id, business_id, category_id, description, reference_image_path, is_active")
      .eq("id", customOptionId)
      .eq("business_id", businessId)
      .eq("is_active", true)
      .single();

    if (!customOpt) {
      return NextResponse.json({ error: "Custom option not found" }, { status: 404 });
    }

    const { data: refFile, error: refErr } = await admin.storage
      .from("custom-references")
      .download(customOpt.reference_image_path);

    if (refErr || !refFile) {
      return NextResponse.json({ error: "Failed to load custom reference image" }, { status: 502 });
    }

    customRefBuffer = Buffer.from(await refFile.arrayBuffer());
    customRefMime = refFile.type || "image/jpeg";
    customPromptHint = customOpt.description ?? categoryId;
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
  let result;
  try {
    result = await generateEdit({
      userImageBuffer,
      mimeType: userMimeType,
      categoryId,
      ...(isCustom
        ? { customRefBuffer, customRefMime, customPromptHint }
        : { optionId: optionId as string }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    console.error("[/api/generate] gemini error:", msg);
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
      category_id: categoryId,
      option_id: isCustom ? null : (optionId as string),
      custom_option_id: isCustom ? customOptionId : null,
      output_image_path: "pending",
    })
    .select("id")
    .single();

  if (genInsertErr || !newGen) {
    return NextResponse.json({ error: "Failed to save generation" }, { status: 500 });
  }

  const generationId = newGen.id;
  const outputPath = `${businessId}/${generationId}.jpg`;

  const { error: outputUploadErr } = await admin.storage
    .from("generations")
    .upload(outputPath, outputJpeg, { contentType: "image/jpeg", upsert: false });

  if (outputUploadErr) {
    await supabase.from("generations").delete().eq("id", generationId);
    return NextResponse.json({ error: "Failed to save output image" }, { status: 502 });
  }

  await supabase
    .from("generations")
    .update({ output_image_path: outputPath })
    .eq("id", generationId);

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
  });
}
