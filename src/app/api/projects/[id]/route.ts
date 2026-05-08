import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function authBusinessId(): Promise<{ businessId: string } | { error: NextResponse }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();
  if (!bizUser)
    return { error: NextResponse.json({ error: "Account not configured" }, { status: 403 }) };

  return { businessId: bizUser.business_id as string };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authBusinessId();
  if ("error" in auth) return auth.error;

  let body: { name?: string };
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const name = body.name?.trim();
  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (name.length > 80) return NextResponse.json({ error: "Name too long (max 80)" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ name })
    .eq("id", id)
    .eq("business_id", auth.businessId)
    .select("id, name")
    .single();

  if (error || !data) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ id: data.id, name: data.name });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authBusinessId();
  if ("error" in auth) return auth.error;

  const supabase = await createClient();

  // Verify ownership and pull storage paths before deletion.
  const { data: project } = await supabase
    .from("projects")
    .select("id, original_image_path")
    .eq("id", id)
    .eq("business_id", auth.businessId)
    .single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const { data: gens } = await supabase
    .from("generations")
    .select("output_image_path")
    .eq("project_id", id);

  const admin = createAdminClient();

  // Best-effort storage cleanup. DB cascade still handles rows.
  if (gens && gens.length > 0) {
    const paths = gens.map((g) => g.output_image_path as string).filter(Boolean);
    if (paths.length > 0) await admin.storage.from("generations").remove(paths);
  }
  if (project.original_image_path) {
    await admin.storage.from("house-photos").remove([project.original_image_path as string]);
  }

  const { error: delErr } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("business_id", auth.businessId);
  if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

  return new NextResponse(null, { status: 204 });
}
