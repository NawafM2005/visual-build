// Integration tests: the trial/subscription gate actually blocks generation.
// Seeds the test business's billing state via the service-role client, then
// hits the real /api/generate + /api/preprocess-image endpoints as an authed
// user and asserts the gate's behaviour.
//
// SAFE FOR QUOTA: the gate runs BEFORE body parsing and before any AI call, so
// these POSTs (empty body) never reach Gemini. Blocked cases 402 early; allowed
// cases fall through to a 400 "Invalid form data" — proving the gate was passed.
//
// Requires: E2E user A + service-role key, AND migrations 20260619000002/3
// applied (subscription_status / trial_ends_at columns). If the columns are
// missing the whole suite skips at runtime with a clear note.

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { E2E, userAReady } from "../helpers/env";
import { createAuthedClient, createAdminClient, type AuthedClient } from "../helpers/supa";

const READY = userAReady() && !!E2E.userA.businessId && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
const DAY = 24 * 60 * 60 * 1000;

const admin = READY ? createAdminClient() : null;
const bizId = E2E.userA.businessId;

let authed: AuthedClient | null = null;
let columnsExist = false;
let original: { subscription_status: string; trial_ends_at: string } | null = null;

async function setBilling(status: string, trialEndsAt: string) {
  const { error } = await admin!
    .from("businesses")
    .update({ subscription_status: status, trial_ends_at: trialEndsAt })
    .eq("id", bizId);
  if (error) throw new Error(`seed failed: ${error.message}`);
}

// Empty POST → hits the gate before form parsing. Returns status + error code.
async function attempt(path: string): Promise<{ status: number; code?: string }> {
  const res = await authed!.fetch(path, { method: "POST" });
  let code: string | undefined;
  try {
    code = ((await res.json()) as { code?: string })?.code;
  } catch {
    /* non-JSON body */
  }
  return { status: res.status, code };
}

beforeAll(async () => {
  if (!READY) return;
  authed = await createAuthedClient(E2E.userA);
  const { data, error } = await admin!
    .from("businesses")
    .select("subscription_status, trial_ends_at")
    .eq("id", bizId)
    .single();
  if (error || !data) return; // columns missing or row not found → stays skipped
  columnsExist = true;
  original = data as { subscription_status: string; trial_ends_at: string };
});

afterAll(async () => {
  // Always restore the business to how we found it.
  if (admin && original) {
    await admin.from("businesses").update(original).eq("id", bizId);
  }
});

describe("Billing enforcement — trial/subscription gate", () => {
  test.skipIf(!READY)("expired trial → /api/generate is blocked with SUBSCRIPTION_REQUIRED", async (ctx) => {
    if (!columnsExist) ctx.skip();
    await setBilling("trialing", new Date(Date.now() - DAY).toISOString());
    const gen = await attempt("/api/generate");
    expect(gen.status).toBe(402);
    expect(gen.code).toBe("SUBSCRIPTION_REQUIRED");
  });

  test.skipIf(!READY)("expired trial → /api/preprocess-image is also blocked", async (ctx) => {
    if (!columnsExist) ctx.skip();
    await setBilling("trialing", new Date(Date.now() - DAY).toISOString());
    const pre = await attempt("/api/preprocess-image");
    expect(pre.status).toBe(402);
    expect(pre.code).toBe("SUBSCRIPTION_REQUIRED");
  });

  test.skipIf(!READY)("canceled → blocked with SUBSCRIPTION_REQUIRED", async (ctx) => {
    if (!columnsExist) ctx.skip();
    await setBilling("canceled", new Date(Date.now() - DAY).toISOString());
    const gen = await attempt("/api/generate");
    expect(gen.status).toBe(402);
    expect(gen.code).toBe("SUBSCRIPTION_REQUIRED");
  });

  test.skipIf(!READY)("active → passes the gate (not SUBSCRIPTION_REQUIRED)", async (ctx) => {
    if (!columnsExist) ctx.skip();
    await setBilling("active", new Date(Date.now() - DAY).toISOString());
    const gen = await attempt("/api/generate");
    // Past the gate it fails on the empty body (400) or the fair-use cap (402,
    // no `code`). Either way it must NOT be the subscription block.
    expect(gen.code).not.toBe("SUBSCRIPTION_REQUIRED");
  });

  test.skipIf(!READY)("trialing with a future end → passes the gate", async (ctx) => {
    if (!columnsExist) ctx.skip();
    await setBilling("trialing", new Date(Date.now() + 7 * DAY).toISOString());
    const gen = await attempt("/api/generate");
    expect(gen.code).not.toBe("SUBSCRIPTION_REQUIRED");
  });
});
