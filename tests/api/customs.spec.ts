// Covers COPT-017/018 + CCAT-014/015 — custom-option / custom-category route
// cross-tenant ownership checks.

import { describe, test, expect, afterAll } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady, userBReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";
import {
  createTestCustomOption,
  createTestCustomCategory,
  deleteTestRow,
} from "../helpers/seed";

const BOTH_USERS = userAReady() && userBReady() && !!E2E.userA.businessId && !!E2E.userB.businessId;

const cleanup: Array<() => Promise<void>> = [];
afterAll(async () => {
  for (const fn of cleanup) await fn().catch(() => {});
});

describe("Custom options + custom categories API", () => {
  test("COPT-017 POST /api/custom-options anon → 401", async () => {
    const res = await anonFetch("/api/custom-options", { method: "POST", body: JSON.stringify({}) });
    expect(res.status).toBe(401);
  });

  test("CCAT-014 POST /api/custom-categories anon → 401", async () => {
    const res = await anonFetch("/api/custom-categories", { method: "POST", body: JSON.stringify({}) });
    expect(res.status).toBe(401);
  });

  test.skipIf(!BOTH_USERS)(
    "COPT-018 cross-business custom-option mutation is rejected",
    async () => {
      const opt = await createTestCustomOption(E2E.userA.businessId);
      cleanup.push(() => deleteTestRow("custom_options", opt.id));

      const b = await createAuthedClient(E2E.userB);
      // PATCH against A's option from B's session — should 401/403/404.
      const form = new FormData();
      form.append("label", "owned-by-B");
      const res = await b.fetch(`/api/custom-options/${opt.id}`, {
        method: "PATCH",
        body: form,
      });
      expect([401, 403, 404]).toContain(res.status);
    },
  );

  test.skipIf(!BOTH_USERS)(
    "CCAT-015 cross-business custom-category mutation is rejected",
    async () => {
      const cat = await createTestCustomCategory(E2E.userA.businessId);
      cleanup.push(() => deleteTestRow("custom_categories", cat.id));

      const b = await createAuthedClient(E2E.userB);
      const res = await b.fetch(`/api/custom-categories/${cat.id}`, {
        method: "PATCH",
        body: JSON.stringify({ label: "owned-by-B" }),
      });
      expect([401, 403, 404]).toContain(res.status);
    },
  );
});
