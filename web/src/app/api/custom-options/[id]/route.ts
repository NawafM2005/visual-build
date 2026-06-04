import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCachedSignedUrl } from "@/lib/db/signed-url-cache";

export const runtime = "nodejs";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

async function resolveAuth(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();
  if (!bizUser) return null;

  return { supabase, businessId: bizUser.business_id as string };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await resolveAuth(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, businessId } = auth;

  // Verify ownership
  const { data: existing } = await supabase
    .from("custom_options")
    .select("id, reference_image_path")
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const image = form.get("image");
  const label = form.get("label");
  const description = form.get("description");

  const updates: Record<string, unknown> = {};
  if (typeof label === "string" && label.trim()) {
    updates.label = label.trim();
  }
  if (typeof description === "string") {
    updates.description = description.trim() || null;
  }

  const admin = createAdminClient();
  const storagePath = existing.reference_image_path as string;

  if (image instanceof File) {
    if (!ALLOWED_MIMES.has(image.type)) {
      return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
    }
    if (image.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 400 });
    }

    const imageBuffer = Buffer.from(await image.arrayBuffer());
    const { error: uploadErr } = await admin.storage
      .from("custom-references")
      .upload(storagePath, imageBuffer, { contentType: image.type, upsert: true });

    if (uploadErr) {
      return NextResponse.json({ error: "Failed to upload image" }, { status: 502 });
    }

    // Path was overwritten; drop the cached URL so subsequent renders sign fresh.
    invalidateCachedSignedUrl("custom-references", storagePath);
  }

  if (Object.keys(updates).length > 0) {
    await supabase.from("custom_options").update(updates).eq("id", id);
  }

  const { data: updated } = await supabase
    .from("custom_options")
    .select("id, category_id, custom_category_id, label, description, reference_image_path, is_active, created_at")
    .eq("id", id)
    .single();

  const { data: signed } = await admin.storage
    .from("custom-references")
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json({
    id: updated?.id,
    categoryId: updated?.category_id ?? null,
    customCategoryId: updated?.custom_category_id ?? null,
    label: updated?.label,
    description: updated?.description ?? null,
    referenceImagePath: updated?.reference_image_path,
    referenceImageUrl: signed?.signedUrl ?? "",
    isActive: updated?.is_active,
    created_at: updated?.created_at,
  });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await resolveAuth(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, businessId } = auth;

  // Verify ownership
  const { data: existing } = await supabase
    .from("custom_options")
    .select("id")
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Soft-delete
  await supabase.from("custom_options").update({ is_active: false }).eq("id", id);

  return NextResponse.json({ ok: true });
}
