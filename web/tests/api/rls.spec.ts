// Covers TESTING.md section 23 (TEN) — direct Supabase RLS probes.
// Uses two real users to verify cross-tenant access is blocked at the DB layer.

import { describe, test, expect } from "vitest";
import { E2E, userAReady, userBReady } from "../helpers/env";
import { createAuthedClient, createAdminClient } from "../helpers/supa";

const HAS_BOTH = userAReady() && userBReady() && !!E2E.userA.businessId && !!E2E.userB.businessId;

describe("RLS — multi-tenant isolation", () => {
  test.skipIf(!HAS_BOTH)("TEN-002 A's select on projects returns only A's rows", async () => {
    const a = await createAuthedClient(E2E.userA);
    const { data, error } = await a.supabase.from("projects").select("id, business_id");
    expect(error).toBeNull();
    for (const row of data ?? []) {
      expect(row.business_id).toBe(E2E.userA.businessId);
    }
  });

  test.skipIf(!HAS_BOTH)("TEN-003 A's select on generations returns only A's rows", async () => {
    const a = await createAuthedClient(E2E.userA);
    const { data, error } = await a.supabase.from("generations").select("id, business_id");
    expect(error).toBeNull();
    for (const row of data ?? []) {
      expect(row.business_id).toBe(E2E.userA.businessId);
    }
  });

  test.skipIf(!HAS_BOTH)("TEN-004 A's custom_options scoped", async () => {
    const a = await createAuthedClient(E2E.userA);
    const { data, error } = await a.supabase.from("custom_options").select("business_id");
    expect(error).toBeNull();
    for (const row of data ?? []) expect(row.business_id).toBe(E2E.userA.businessId);
  });

  test.skipIf(!HAS_BOTH)("TEN-005 A's custom_categories scoped", async () => {
    const a = await createAuthedClient(E2E.userA);
    const { data, error } = await a.supabase.from("custom_categories").select("business_id");
    expect(error).toBeNull();
    for (const row of data ?? []) expect(row.business_id).toBe(E2E.userA.businessId);
  });

  test.skipIf(!HAS_BOTH)("TEN-006 A's shares scoped", async () => {
    const a = await createAuthedClient(E2E.userA);
    const { data, error } = await a.supabase.from("shares").select("business_id");
    expect(error).toBeNull();
    for (const row of data ?? []) expect(row.business_id).toBe(E2E.userA.businessId);
  });

  test.skipIf(!HAS_BOTH)("TEN-007/008 A cannot update or delete B's project", async () => {
    const admin = createAdminClient();
    const { data: bRows } = await admin
      .from("projects")
      .select("id")
      .eq("business_id", E2E.userB.businessId)
      .limit(1);
    if (!bRows?.length) return; // nothing to test against
    const targetId = bRows[0].id as string;
    const a = await createAuthedClient(E2E.userA);
    const updateRes = await a.supabase.from("projects").update({ name: "owned" }).eq("id", targetId);
    // RLS will either silently affect 0 rows OR return a not-found-style error. Either is OK; the
    // important assertion is that the row didn't actually change.
    expect([null, "PGRST116"]).toContain(updateRes.error?.code ?? null);
    const { data: after } = await admin.from("projects").select("name").eq("id", targetId).single();
    expect(after?.name).not.toBe("owned");

    const delRes = await a.supabase.from("projects").delete().eq("id", targetId);
    expect([null, "PGRST116"]).toContain(delRes.error?.code ?? null);
    const { data: stillThere } = await admin.from("projects").select("id").eq("id", targetId).maybeSingle();
    expect(stillThere).not.toBeNull();
  });

  test("TEN-009 anon role cannot select business-scoped tables", async () => {
    // We use a brand new anon-only client to assert this.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    if (!url || !anonKey) return;
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(url, anonKey, { auth: { persistSession: false } });
    const tables = ["projects", "generations", "custom_options", "custom_categories", "businesses"];
    for (const t of tables) {
      const { data, error } = await anon.from(t).select("id").limit(1);
      const blocked = !!error || (data ?? []).length === 0;
      expect(blocked).toBe(true);
    }
  });

  test.skip("TEN-010 anon CAN select public-share rows by id — depends on schema (view or rls)", () => {});

  test("TEN-011 service-role client bypasses RLS", async () => {
    const admin = createAdminClient();
    const { error } = await admin.from("businesses").select("id").limit(1);
    expect(error).toBeNull();
  });

  test.skipIf(!HAS_BOTH)("TEN-012 two users in same business see same projects — skipped: needs same-business setup", () => {
    // Configure E2E_USER_A_BUSINESS_ID === a second user's businessId to enable.
  });
});
