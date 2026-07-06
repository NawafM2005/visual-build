import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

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

// Remove an employee from a business: unlink and delete their auth user. Refuses
// to remove a sole owner (use delete-business instead).
export async function DELETE(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.res;

  let body: { businessId?: string; userId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { businessId, userId } = body;
  if (!businessId?.trim() || !userId?.trim()) {
    return NextResponse.json({ error: "businessId and userId are required" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Look up the target membership + the full roster to protect the last owner.
  const { data: members } = await admin
    .from("business_users")
    .select("user_id, role")
    .eq("business_id", businessId.trim());
  const target = (members ?? []).find((m) => (m as { user_id: string }).user_id === userId.trim());
  if (!target) {
    return NextResponse.json({ error: "Member not found in this business" }, { status: 404 });
  }
  if ((target as { role: string }).role === "owner") {
    const ownerCount = (members ?? []).filter((m) => (m as { role: string }).role === "owner").length;
    if (ownerCount <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the sole owner — delete the business instead." },
        { status: 400 },
      );
    }
  }

  const { error: unlinkErr } = await admin
    .from("business_users")
    .delete()
    .eq("business_id", businessId.trim())
    .eq("user_id", userId.trim());
  if (unlinkErr) return NextResponse.json({ error: unlinkErr.message }, { status: 500 });

  try {
    await admin.auth.admin.deleteUser(userId.trim());
  } catch (err) {
    console.warn("[admin] deleteUser failed", userId, err instanceof Error ? err.message : err);
  }

  return NextResponse.json({ ok: true });
}
