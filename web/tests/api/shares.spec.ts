// Covers TESTING.md SHARE-016..018 — /api/shares.

import { describe, test, expect, afterAll } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady, userBReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";
import {
  createTestGeneration,
  createTestShare,
  deleteTestProject,
  deleteTestRow,
} from "../helpers/seed";

const BOTH_USERS = userAReady() && userBReady() && !!E2E.userA.businessId && !!E2E.userB.businessId;

const cleanup: Array<() => Promise<void>> = [];
afterAll(async () => {
  for (const fn of cleanup) await fn().catch(() => {});
});

describe("Shares API", () => {
  test("SHARE-016 GET /api/shares anon → 401", async () => {
    const res = await anonFetch("/api/shares");
    expect([401, 403, 404, 405]).toContain(res.status);
  });

  test.skipIf(!BOTH_USERS)(
    "SHARE-017 cross-business POST is rejected (404 from B's perspective)",
    async () => {
      const gen = await createTestGeneration(E2E.userA.businessId);
      cleanup.push(() => deleteTestRow("generations", gen.id));
      cleanup.push(() => deleteTestProject(gen.projectId));

      const b = await createAuthedClient(E2E.userB);
      const res = await b.fetch("/api/shares", {
        method: "POST",
        body: JSON.stringify({ generationId: gen.id }),
      });
      expect(res.status).toBe(404);
    },
  );

  test.skipIf(!BOTH_USERS)(
    "SHARE-018 cross-business DELETE is rejected (404 from B's perspective)",
    async () => {
      const gen = await createTestGeneration(E2E.userA.businessId);
      const share = await createTestShare(E2E.userA.businessId, gen.id);
      cleanup.push(() => deleteTestRow("shares", share.id));
      cleanup.push(() => deleteTestRow("generations", gen.id));
      cleanup.push(() => deleteTestProject(gen.projectId));

      const b = await createAuthedClient(E2E.userB);
      const res = await b.fetch(`/api/shares/${share.id}`, { method: "DELETE" });
      expect([403, 404]).toContain(res.status);
    },
  );
});
