import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCachedSignedUrl } from "@/lib/db/signed-url-cache";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 15 * 1024 * 1024;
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
    .select("business_id")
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
      .select("business_id")
      .eq("user_id", user.id)
      .single();
    bizUser = refreshed;
  }

  const businessId = bizUser!.business_id;
  const admin = createAdminClient();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const cleaned = form.get("cleanedImage");
  if (!(cleaned instanceof File)) {
    return NextResponse.json({ error: "cleanedImage is required" }, { status: 400 });
  }
  if (!ALLOWED_MIMES.has(cleaned.type)) {
    return NextResponse.json({ error: "Cleaned image must be JPEG or PNG" }, { status: 400 });
  }
  if (cleaned.size > MAX_BYTES) {
    return NextResponse.json({ error: "Cleaned image too large" }, { status: 400 });
  }
  const cleanedBytes = Buffer.from(await cleaned.arrayBuffer());

  const projectIdRaw = form.get("projectId");
  const hasProjectId = typeof projectIdRaw === "string" && projectIdRaw.trim() !== "";

  let projectId: string;
  let originalPath: string;
  let isNewProject: boolean;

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
    projectId = project.id;
    originalPath = project.original_image_path;
    isNewProject = false;
  } else {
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

  const { error: uploadErr } = await admin.storage
    .from("house-photos")
    .upload(originalPath, cleanedBytes, {
      contentType: "image/jpeg",
      upsert: !isNewProject,
    });

  if (uploadErr) {
    if (isNewProject) {
      await supabase.from("projects").delete().eq("id", projectId);
    }
    return NextResponse.json({ error: "Failed to save cleaned photo" }, { status: 502 });
  }

  // Overwrote the existing file — drop any cached signed URL so the next
  // render signs a fresh one (browser then sees a different URL and
  // re-downloads instead of serving stale-cached content).
  if (!isNewProject) {
    invalidateCachedSignedUrl("house-photos", originalPath);
  }

  if (isNewProject) {
    await supabase
      .from("projects")
      .update({ original_image_path: originalPath })
      .eq("id", projectId);
  }

  const { data: signed } = await admin.storage
    .from("house-photos")
    .createSignedUrl(originalPath, SIGNED_URL_TTL);

  const { data: proj } = await supabase
    .from("projects")
    .select("name")
    .eq("id", projectId)
    .single();

  return NextResponse.json({
    projectId,
    projectName: proj?.name ?? projectName(),
    isNewProject,
    originalUrl: signed?.signedUrl ?? "",
  });
}
