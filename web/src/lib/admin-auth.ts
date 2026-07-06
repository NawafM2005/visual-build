import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Shared operator-only guard for /api/admin/* routes. Single-admin model keyed
// off the ADMIN_EMAIL env var (same check as admin/layout.tsx). Service-role
// clients bypass RLS, so every admin route must gate on this first.
export async function verifyAdmin(): Promise<{ ok: true } | { ok: false; res: NextResponse }> {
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
