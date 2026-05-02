import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

  const { categoryId, optionId, hidden } = body as {
    categoryId?: unknown;
    optionId?: unknown;
    hidden?: unknown;
  };

  if (typeof categoryId !== "string" || !categoryId) {
    return NextResponse.json({ error: "categoryId required" }, { status: 400 });
  }
  if (typeof optionId !== "string" || !optionId) {
    return NextResponse.json({ error: "optionId required" }, { status: 400 });
  }
  if (typeof hidden !== "boolean") {
    return NextResponse.json({ error: "hidden (boolean) required" }, { status: 400 });
  }

  if (hidden) {
    await supabase.from("hidden_options").upsert({
      business_id: businessId,
      category_id: categoryId,
      option_id: optionId,
    });
  } else {
    await supabase
      .from("hidden_options")
      .delete()
      .eq("business_id", businessId)
      .eq("category_id", categoryId)
      .eq("option_id", optionId);
  }

  return NextResponse.json({ ok: true });
}
