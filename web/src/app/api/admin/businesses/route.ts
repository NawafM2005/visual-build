import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLAN } from "@/lib/pricing";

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

  let body: { businessName?: string; ownerEmail?: string; ownerPassword?: string; ownerName?: string; monthlyCap?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { businessName, ownerEmail, ownerPassword, ownerName, monthlyCap } = body;
  if (!businessName?.trim() || !ownerEmail?.trim() || !ownerPassword?.trim()) {
    return NextResponse.json({ error: "businessName, ownerEmail and ownerPassword are required" }, { status: 400 });
  }
  const trimmedOwnerName = ownerName?.trim() || null;

  const admin = createAdminClient();

  // Create the Supabase Auth user
  const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
    email: ownerEmail.trim(),
    password: ownerPassword.trim(),
    email_confirm: true,
  });
  if (authErr || !authUser.user) {
    return NextResponse.json({ error: authErr?.message ?? "Failed to create auth user" }, { status: 500 });
  }

  // Create the business
  const { data: business, error: bizErr } = await admin
    .from("businesses")
    .insert({ name: businessName.trim(), monthly_generation_cap: monthlyCap ?? PLAN.fairUseCap })
    .select("id")
    .single();
  if (bizErr || !business) {
    // Roll back auth user
    await admin.auth.admin.deleteUser(authUser.user.id);
    return NextResponse.json({ error: bizErr?.message ?? "Failed to create business" }, { status: 500 });
  }

  // Link user to business as owner
  const { error: linkErr } = await admin
    .from("business_users")
    .insert({ user_id: authUser.user.id, business_id: business.id, role: "owner", name: trimmedOwnerName });
  if (linkErr) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    await admin.from("businesses").delete().eq("id", business.id);
    return NextResponse.json({ error: linkErr.message }, { status: 500 });
  }

  return NextResponse.json({ businessId: business.id, userId: authUser.user.id });
}
