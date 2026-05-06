import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_LABEL = 60;
const MAX_DESC = 200;
const MAX_PRESERVE = 400;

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

  let body: { label?: string; targetDescription?: string; preserveHints?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const label = (body.label ?? "").trim();
  const targetDescription = (body.targetDescription ?? "").trim();
  const preserveHints = (body.preserveHints ?? "").trim();

  if (!label || label.length > MAX_LABEL) {
    return NextResponse.json(
      { error: `Label is required (≤ ${MAX_LABEL} characters)` },
      { status: 400 },
    );
  }
  if (!targetDescription || targetDescription.length > MAX_DESC) {
    return NextResponse.json(
      { error: `Target description is required (≤ ${MAX_DESC} characters)` },
      { status: 400 },
    );
  }
  if (!preserveHints || preserveHints.length > MAX_PRESERVE) {
    return NextResponse.json(
      { error: `Preserve hints are required (≤ ${MAX_PRESERVE} characters)` },
      { status: 400 },
    );
  }

  const { data: row, error } = await supabase
    .from("custom_categories")
    .insert({
      business_id: businessId,
      label,
      target_description: targetDescription,
      preserve_hints: preserveHints,
      is_active: true,
    })
    .select("id, label, target_description, preserve_hints, is_active, created_at")
    .single();

  if (error || !row) {
    return NextResponse.json({ error: "Failed to create custom category" }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: row.id,
      label: row.label,
      targetDescription: row.target_description,
      preserveHints: row.preserve_hints,
      isActive: row.is_active,
      created_at: row.created_at,
    },
    { status: 201 },
  );
}
