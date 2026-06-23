// Black-box contract tests for the Stripe webhook endpoint, hit over HTTP
// against the running dev server. These need NO Stripe keys and NO valid
// signature — they assert the endpoint exists and rejects unsigned/forged
// requests. (Signed-event behaviour is covered white-box in
// tests/unit/stripe-webhook.spec.ts.)

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";

const PATH = "/api/stripe/webhook";

describe("Stripe webhook — endpoint contract", () => {
  test("endpoint exists (POST is not 404)", async () => {
    const res = await anonFetch(PATH, { method: "POST", body: "{}" });
    expect(res.status).not.toBe(404);
  });

  test("POST with no stripe-signature is rejected (never 2xx)", async () => {
    const res = await anonFetch(PATH, { method: "POST", body: "{}" });
    // 400 (missing signature) when the secret is configured, or 500 (not
    // configured) otherwise. Either way it must NOT process / 2xx.
    expect([400, 500]).toContain(res.status);
  });

  test("POST with a forged signature does not succeed", async () => {
    const res = await anonFetch(PATH, {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=deadbeef" },
      body: JSON.stringify({ type: "checkout.session.completed", data: { object: {} } }),
    });
    // Forged sig → 400 (rejected) when secret set, or 500 if secret unset.
    expect([400, 500]).toContain(res.status);
  });

  test("GET is not allowed (405)", async () => {
    const res = await anonFetch(PATH, { method: "GET" });
    expect(res.status).toBe(405);
  });
});
