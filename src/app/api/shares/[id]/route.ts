import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: shareId } = await params;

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

  const { data: share } = await supabase
    .from("shares")
    .select("id")
    .eq("id", shareId)
    .eq("business_id", businessId)
    .single();
  if (!share) return NextResponse.json({ error: "Share not found" }, { status: 404 });

  await supabase.from("shares").update({ is_public: false }).eq("id", shareId);

  return new NextResponse(null, { status: 204 });
}
