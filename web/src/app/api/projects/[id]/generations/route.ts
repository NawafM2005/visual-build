import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectGenerations } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // RLS on generations ensures only this business's data is returned,
  // so querying by project_id is safe even without an explicit ownership check.
  const generations = await getProjectGenerations(projectId);
  return NextResponse.json(generations);
}
