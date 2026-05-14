// Sanity-check that .env.test (with .env.local fallback) is wired up for the
// Playwright + Vitest suite. Prints PASS/FAIL per probe. NEVER prints secrets.
//
// Run:  npx tsx scripts/check-test-env.ts

import { createClient } from "@supabase/supabase-js";
import { E2E, userAReady, userBReady } from "../tests/helpers/env";

type Result = { name: string; ok: boolean; detail?: string };
const results: Result[] = [];

function pass(name: string, detail?: string) {
  results.push({ name, ok: true, detail });
}
function fail(name: string, detail: string) {
  results.push({ name, ok: false, detail });
}

function present(name: string, v: string | undefined): boolean {
  if (v && v.trim().length > 0) {
    pass(`${name} set`);
    return true;
  }
  fail(`${name} set`, "missing");
  return false;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

  console.log("─ Env presence ─────────────────────────────");
  const haveUrl = present("NEXT_PUBLIC_SUPABASE_URL", url);
  const haveAnon = present("NEXT_PUBLIC_SUPABASE_ANON_KEY", anon);
  const haveService = present("SUPABASE_SERVICE_ROLE_KEY", service);
  present("E2E_USER_A_EMAIL", E2E.userA.email);
  present("E2E_USER_A_PASSWORD", E2E.userA.password);
  present("E2E_USER_A_BUSINESS_ID", E2E.userA.businessId);
  present("E2E_USER_B_EMAIL", E2E.userB.email);
  present("E2E_USER_B_PASSWORD", E2E.userB.password);
  present("E2E_USER_B_BUSINESS_ID", E2E.userB.businessId);
  pass(`E2E_BASE_URL = ${E2E.baseUrl}`);

  // Quick UUID-looks-right check on business ids.
  const uuidRe = /^[0-9a-f-]{36}$/i;
  if (E2E.userA.businessId && !uuidRe.test(E2E.userA.businessId))
    fail("E2E_USER_A_BUSINESS_ID looks like a UUID", "not a 36-char hex pattern");
  if (E2E.userB.businessId && !uuidRe.test(E2E.userB.businessId))
    fail("E2E_USER_B_BUSINESS_ID looks like a UUID", "not a 36-char hex pattern");

  if (!haveUrl || !haveAnon) {
    print(results);
    process.exit(1);
  }

  console.log("\n─ Auth sign-in probes ──────────────────────");
  for (const u of [
    { tag: "User A", email: E2E.userA.email, password: E2E.userA.password, expectedBiz: E2E.userA.businessId },
    { tag: "User B", email: E2E.userB.email, password: E2E.userB.password, expectedBiz: E2E.userB.businessId },
  ]) {
    if (!u.email || !u.password) {
      fail(`${u.tag} sign-in`, "creds missing");
      continue;
    }
    const sb = createClient(url!, anon!, { auth: { persistSession: false } });
    const { data, error } = await sb.auth.signInWithPassword({ email: u.email, password: u.password });
    if (error || !data.session) {
      fail(`${u.tag} sign-in`, error?.message ?? "no session returned");
      continue;
    }
    pass(`${u.tag} sign-in`);
    // Sanity-check business_users mapping using the same authed session.
    const { data: bu, error: buErr } = await sb
      .from("business_users")
      .select("business_id")
      .eq("user_id", data.user!.id)
      .maybeSingle();
    if (buErr || !bu) {
      fail(`${u.tag} business_users row`, buErr?.message ?? "no row");
    } else if (u.expectedBiz && bu.business_id !== u.expectedBiz) {
      fail(`${u.tag} business_users row`, `business_id ${bu.business_id} ≠ expected ${u.expectedBiz}`);
    } else {
      pass(`${u.tag} business_users row matches expected business_id`);
    }
    await sb.auth.signOut();
  }

  if (haveService) {
    console.log("\n─ Service-role probe ───────────────────────");
    const admin = createClient(url!, service!, { auth: { persistSession: false } });
    const { error } = await admin.from("businesses").select("id").limit(1);
    if (error) fail("Service-role select businesses", error.message);
    else pass("Service-role select businesses");
    const { error: bucketErr } = await admin.storage.listBuckets();
    if (bucketErr) fail("Service-role listBuckets", bucketErr.message);
    else pass("Service-role listBuckets");
  }

  console.log("\n─ Dev server reachability ──────────────────");
  try {
    const res = await fetch(E2E.baseUrl, { method: "GET" });
    if (res.ok) pass(`GET ${E2E.baseUrl} → ${res.status}`);
    else fail(`GET ${E2E.baseUrl}`, `status ${res.status}`);
  } catch (err) {
    fail(`GET ${E2E.baseUrl}`, err instanceof Error ? err.message : String(err));
  }

  print(results);
  const anyFail = results.some((r) => !r.ok);
  process.exit(anyFail ? 1 : 0);
}

function print(rs: Result[]) {
  console.log("\n─ Summary ─────────────────────────────────");
  for (const r of rs) {
    const symbol = r.ok ? "✓" : "✗";
    const tail = r.detail ? ` — ${r.detail}` : "";
    console.log(`${symbol} ${r.name}${tail}`);
  }
  const ok = rs.filter((r) => r.ok).length;
  console.log(`\n${ok}/${rs.length} passed.`);
}

main().catch((err) => {
  console.error("check-test-env failed:", err);
  process.exit(1);
});

void userAReady;
void userBReady;
