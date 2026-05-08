import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();
  if (!bizUser)
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });

  const businessId = bizUser.business_id as string;

  const { data: gen } = await supabase
    .from("generations")
    .select("id, output_image_path")
    .eq("id", id)
    .eq("business_id", businessId)
    .single();
  if (!gen) return NextResponse.json({ error: "Generation not found" }, { status: 404 });

  const admin = createAdminClient();
  if (gen.output_image_path) {
    await admin.storage.from("generations").remove([gen.output_image_path as string]);
  }

  const { error: delErr } = await supabase
    .from("generations")
    .delete()
    .eq("id", id)
    .eq("business_id", businessId);
  if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

  return new NextResponse(null, { status: 204 });
}
