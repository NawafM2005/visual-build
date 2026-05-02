import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIES } from "@/lib/categories";

export const runtime = "nodejs";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const VALID_CATEGORY_IDS: Set<string> = new Set(CATEGORIES.map((c) => c.id));

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();
  if (!bizUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const businessId = bizUser.business_id as string;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const image = form.get("image");
  const categoryId = form.get("categoryId");
  const label = form.get("label");
  const description = form.get("description");

  if (!(image instanceof File)) {
    return NextResponse.json({ error: "image is required" }, { status: 400 });
  }
  if (!ALLOWED_MIMES.has(image.type)) {
    return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
  }
  if (image.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 400 });
  }
  if (typeof categoryId !== "string" || !VALID_CATEGORY_IDS.has(categoryId)) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
  }
  if (typeof label !== "string" || !label.trim()) {
    return NextResponse.json({ error: "label is required" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Insert the row first to get the ID
  const { data: newRow, error: insertErr } = await supabase
    .from("custom_options")
    .insert({
      business_id: businessId,
      category_id: categoryId,
      label: label.trim(),
      description: typeof description === "string" && description.trim() ? description.trim() : null,
      reference_image_path: "pending",
      is_active: true,
    })
    .select()
    .single();

  if (insertErr || !newRow) {
    return NextResponse.json({ error: "Failed to create custom option" }, { status: 500 });
  }

  const newId = newRow.id as string;
  const storagePath = `${businessId}/${newId}.jpg`;

  const imageBuffer = Buffer.from(await image.arrayBuffer());
  const { error: uploadErr } = await admin.storage
    .from("custom-references")
    .upload(storagePath, imageBuffer, { contentType: image.type, upsert: false });

  if (uploadErr) {
    await supabase.from("custom_options").delete().eq("id", newId);
    return NextResponse.json({ error: "Failed to upload image" }, { status: 502 });
  }

  const { error: updateErr } = await supabase
    .from("custom_options")
    .update({ reference_image_path: storagePath })
    .eq("id", newId);

  if (updateErr) {
    return NextResponse.json({ error: "Failed to update reference path" }, { status: 500 });
  }

  const { data: signed } = await admin.storage
    .from("custom-references")
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json(
    {
      id: newId,
      categoryId,
      label: label.trim(),
      description: typeof description === "string" && description.trim() ? description.trim() : null,
      referenceImagePath: storagePath,
      referenceImageUrl: signed?.signedUrl ?? "",
      isActive: true,
      created_at: newRow.created_at as string,
    },
    { status: 201 },
  );
}
