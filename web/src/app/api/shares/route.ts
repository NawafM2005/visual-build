import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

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
  if (!bizUser)
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });

  const businessId = bizUser.business_id as string;

  let body: { generationId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { generationId } = body;
  if (!generationId)
    return NextResponse.json({ error: "generationId required" }, { status: 400 });

  // Verify generation belongs to this business
  const { data: gen } = await supabase
    .from("generations")
    .select("id")
    .eq("id", generationId)
    .eq("business_id", businessId)
    .single();
  if (!gen) return NextResponse.json({ error: "Generation not found" }, { status: 404 });

  // Idempotent: reuse an existing public link for this generation rather than
  // minting a duplicate on every click (duplicates would leak past a revoke,
  // since the UI only knows about one share id).
  const { data: existing } = await supabase
    .from("shares")
    .select("id")
    .eq("generation_id", generationId)
    .eq("business_id", businessId)
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return NextResponse.json({ shareId: existing.id });

  const { data: share, error: shareErr } = await supabase
    .from("shares")
    .insert({ generation_id: generationId, business_id: businessId, is_public: true })
    .select("id")
    .single();

  if (shareErr || !share)
    return NextResponse.json({ error: "Failed to create share" }, { status: 500 });

  return NextResponse.json({ shareId: share.id });
}
