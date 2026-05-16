import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_LABEL = 60;
const MAX_DESC = 200;
const MAX_PRESERVE = 400;

async function resolveAuth() {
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
  const auth = await resolveAuth();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, businessId } = auth;

  const { data: existing } = await supabase
    .from("custom_categories")
    .select("id")
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { label?: string; targetDescription?: string; preserveHints?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  if (typeof body.label === "string") {
    const v = body.label.trim();
    if (!v || v.length > MAX_LABEL) {
      return NextResponse.json({ error: `Label must be 1–${MAX_LABEL} characters` }, { status: 400 });
    }
    updates.label = v;
  }
  if (typeof body.targetDescription === "string") {
    const v = body.targetDescription.trim();
    if (!v || v.length > MAX_DESC) {
      return NextResponse.json({ error: `Target description must be 1–${MAX_DESC} characters` }, { status: 400 });
    }
    updates.target_description = v;
  }
  if (typeof body.preserveHints === "string") {
    const v = body.preserveHints.trim();
    if (!v || v.length > MAX_PRESERVE) {
      return NextResponse.json({ error: `Preserve hints must be 1–${MAX_PRESERVE} characters` }, { status: 400 });
    }
    updates.preserve_hints = v;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const { data: row, error } = await supabase
    .from("custom_categories")
    .update(updates)
    .eq("id", id)
    .select("id, label, target_description, preserve_hints, is_active, created_at")
    .single();

  if (error || !row) {
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }

  return NextResponse.json({
    id: row.id,
    label: row.label,
    targetDescription: row.target_description,
    preserveHints: row.preserve_hints,
    isActive: row.is_active,
    created_at: row.created_at,
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await resolveAuth();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, businessId } = auth;

  const { data: existing } = await supabase
    .from("custom_categories")
    .select("id")
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Soft-delete: also soft-delete child custom options under this category so
  // they vanish from the configurator. Past generations keep their FK intact.
  await supabase.from("custom_categories").update({ is_active: false }).eq("id", id);
  await supabase
    .from("custom_options")
    .update({ is_active: false })
    .eq("custom_category_id", id);

  return NextResponse.json({ ok: true });
}
