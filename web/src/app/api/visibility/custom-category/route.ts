import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST /api/visibility/custom-category
// Toggles the per-business hide state for a custom category. Mirrors
// /api/visibility/category (built-in) — same shape, server-side validation.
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { customCategoryId, hidden } = body as {
    customCategoryId?: unknown;
    hidden?: unknown;
  };

  if (typeof customCategoryId !== "string" || !customCategoryId) {
    return NextResponse.json(
      { error: "customCategoryId required" },
      { status: 400 },
    );
  }
  if (typeof hidden !== "boolean") {
    return NextResponse.json(
      { error: "hidden (boolean) required" },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("custom_categories")
    .update({ is_hidden: hidden })
    .eq("id", customCategoryId)
    .eq("business_id", businessId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
