import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRecentProjects } from "@/lib/db/queries";
import type { GetProjectsResponse } from "@shared/api-types";

export const runtime = "nodejs";

// GET /api/projects
// Returns the user's business's projects, newest-first, with signed thumbnail
// URLs and per-project generation counts. Limit 50 by default.
export async function GET(req: Request) {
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
  if (!bizUser) return NextResponse.json([] satisfies GetProjectsResponse);

  const url = new URL(req.url);
  const limitParam = url.searchParams.get("limit");
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(limitParam ?? "", 10) || 50),
  );

  const projects = await getRecentProjects(
    bizUser.business_id as string,
    limit,
  );
  return NextResponse.json(projects satisfies GetProjectsResponse);
}
