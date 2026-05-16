import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ shareId: string; file: string }> },
) {
  const { shareId, file } = await params;

  if (file !== "original" && file !== "output") {
    return new Response(null, { status: 404 });
  }

  const admin = createAdminClient();

  // Verify share is public
  const { data: share } = await admin
    .from("shares")
    .select("id, generation_id, is_public")
    .eq("id", shareId)
    .eq("is_public", true)
    .single();

  if (!share) return new Response(null, { status: 404 });

  // Look up the storage paths
  const { data: gen } = await admin
    .from("generations")
    .select("project_id, output_image_path")
    .eq("id", share.generation_id)
    .single();

  if (!gen) return new Response(null, { status: 404 });

  let bucket: string;
  let path: string;

  if (file === "output") {
    bucket = "generations";
    path = gen.output_image_path as string;
  } else {
    const { data: project } = await admin
      .from("projects")
      .select("original_image_path")
      .eq("id", gen.project_id)
      .single();

    if (!project) return new Response(null, { status: 404 });

    bucket = "house-photos";
    path = project.original_image_path as string;
  }

  const { data: blob, error } = await admin.storage.from(bucket).download(path);
  if (error || !blob) return new Response(null, { status: 502 });

  return new Response(blob, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
