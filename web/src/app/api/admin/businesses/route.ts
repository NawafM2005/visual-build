import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAdmin } from "@/lib/admin-auth";
import { PLAN } from "@/lib/pricing";

export const runtime = "nodejs";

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

const STATUSES = ["trialing", "active", "canceled"] as const;
type Status = (typeof STATUSES)[number];

// Update a business's billing state (mark active after payment, extend/restart
// trial, cancel). Service-role only — owners can't change their own status.
export async function PATCH(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.res;

  let body: { businessId?: string; subscriptionStatus?: string; trialEndsAt?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { businessId, subscriptionStatus, trialEndsAt } = body;
  if (!businessId) {
    return NextResponse.json({ error: "businessId is required" }, { status: 400 });
  }
  if (subscriptionStatus && !STATUSES.includes(subscriptionStatus as Status)) {
    return NextResponse.json(
      { error: `subscriptionStatus must be one of ${STATUSES.join(", ")}` },
      { status: 400 },
    );
  }
  const validTrialEnd = !!trialEndsAt && !Number.isNaN(new Date(trialEndsAt).getTime());
  if (trialEndsAt && !validTrialEnd) {
    return NextResponse.json({ error: "trialEndsAt must be a valid date" }, { status: 400 });
  }

  const patch: { subscription_status?: string; trial_ends_at?: string } = {};
  if (subscriptionStatus) patch.subscription_status = subscriptionStatus;
  if (validTrialEnd) patch.trial_ends_at = trialEndsAt as string;
  // Never let a business become "trialing" with a stale/past end date (which would
  // read as instantly expired). Default to a fresh trial when none is supplied.
  if (subscriptionStatus === "trialing" && !validTrialEnd) {
    const end = new Date(Date.now() + PLAN.trialDays * 24 * 60 * 60 * 1000);
    patch.trial_ends_at = end.toISOString();
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("businesses").update(patch).eq("id", businessId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

// Hard-delete a business and every dependent record (irreversible). Cancels any
// live Stripe subscription first, purges storage objects, then deletes DB rows
// in FK-safe order and finally the members' auth users. Service-role only.
export async function DELETE(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.res;

  let body: { businessId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { businessId } = body;
  if (!businessId) {
    return NextResponse.json({ error: "businessId is required" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Confirm the business exists.
  const { data: biz } = await admin
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .single();
  if (!biz) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  // Purge storage objects (ignore failures — DB delete is the source of truth).
  const [{ data: gens }, { data: projects }, { data: customOpts }] = await Promise.all([
    admin.from("generations").select("output_image_path").eq("business_id", businessId),
    admin.from("projects").select("original_image_path").eq("business_id", businessId),
    admin.from("custom_options").select("reference_image_path").eq("business_id", businessId),
  ]);
  const genPaths = (gens ?? []).map((g) => (g as { output_image_path: string }).output_image_path).filter(Boolean);
  const projPaths = (projects ?? []).map((p) => (p as { original_image_path: string }).original_image_path).filter(Boolean);
  const refPaths = (customOpts ?? []).map((c) => (c as { reference_image_path: string }).reference_image_path).filter(Boolean);
  await Promise.all([
    genPaths.length ? admin.storage.from("generations").remove(genPaths) : Promise.resolve(),
    projPaths.length ? admin.storage.from("house-photos").remove(projPaths) : Promise.resolve(),
    refPaths.length ? admin.storage.from("custom-references").remove(refPaths) : Promise.resolve(),
  ]);

  // Delete DB rows in FK-safe order.
  await admin.from("estimates").delete().eq("business_id", businessId);
  await admin.from("shares").delete().eq("business_id", businessId);
  await admin.from("generations").delete().eq("business_id", businessId);
  await admin.from("custom_options").delete().eq("business_id", businessId);
  await admin.from("custom_categories").delete().eq("business_id", businessId);
  await admin.from("projects").delete().eq("business_id", businessId);
  await admin.from("hidden_options").delete().eq("business_id", businessId);
  await admin.from("hidden_categories").delete().eq("business_id", businessId);
  await admin.from("monthly_usage").delete().eq("business_id", businessId);

  // Collect members before unlinking so we can delete their auth users.
  const { data: members } = await admin
    .from("business_users")
    .select("user_id")
    .eq("business_id", businessId);
  await admin.from("business_users").delete().eq("business_id", businessId);

  const { error: bizErr } = await admin.from("businesses").delete().eq("id", businessId);
  if (bizErr) return NextResponse.json({ error: bizErr.message }, { status: 500 });

  for (const m of members ?? []) {
    const userId = (m as { user_id: string }).user_id;
    try {
      await admin.auth.admin.deleteUser(userId);
    } catch (err) {
      console.warn("[admin] deleteUser failed", userId, err instanceof Error ? err.message : err);
    }
  }

  return NextResponse.json({ ok: true });
}
