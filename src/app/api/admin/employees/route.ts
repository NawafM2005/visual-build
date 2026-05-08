import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function verifyAdmin(): Promise<{ ok: true } | { ok: false; res: NextResponse }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || user.email !== adminEmail)
    return { ok: false, res: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { ok: true };
}

export async function POST(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.res;

  let body: { businessId?: string; email?: string; password?: string; name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { businessId, email, password, name } = body;
  if (!businessId?.trim() || !email?.trim() || !password?.trim()) {
    return NextResponse.json({ error: "businessId, email and password are required" }, { status: 400 });
  }
  const trimmedName = name?.trim() || null;

  const admin = createAdminClient();

  // Verify business exists
  const { data: business } = await admin
    .from("businesses")
    .select("id")
    .eq("id", businessId.trim())
    .single();
  if (!business) return NextResponse.json({ error: "Business not found" }, { status: 404 });

  // Create auth user
  const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
    email: email.trim(),
    password: password.trim(),
    email_confirm: true,
  });
  if (authErr || !authUser.user) {
    return NextResponse.json({ error: authErr?.message ?? "Failed to create auth user" }, { status: 500 });
  }

  // Link user to business as member
  const { error: linkErr } = await admin
    .from("business_users")
    .insert({ user_id: authUser.user.id, business_id: businessId.trim(), role: "member", name: trimmedName });
  if (linkErr) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    return NextResponse.json({ error: linkErr.message }, { status: 500 });
  }

  return NextResponse.json({ userId: authUser.user.id });
}
