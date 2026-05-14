// Covers API-023/024 — /api/projects/[id]/generations.

import { describe, test, expect, afterAll } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady, userBReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";
import { createTestProject, deleteTestProject } from "../helpers/seed";

const BOTH_USERS = userAReady() && userBReady() && !!E2E.userA.businessId && !!E2E.userB.businessId;

const cleanup: Array<() => Promise<void>> = [];
afterAll(async () => {
  for (const fn of cleanup) await fn().catch(() => {});
});

describe("Projects API", () => {
  test("API-023 anon GET → 401 / 403 / 404", async () => {
    const res = await anonFetch("/api/projects/00000000-0000-0000-0000-000000000000/generations");
    expect([401, 403, 404]).toContain(res.status);
  });

  test.skipIf(!BOTH_USERS)(
    "API-024 cross-business project GET leaks no data (RLS-empty array or 403/404)",
    async () => {
      // The route comment notes it relies on RLS to silently filter, so a
      // cross-tenant GET may return 200 with `[]` rather than 404. Either is
      // safe — what matters is that no generation rows from Business A leak.
      const project = await createTestProject(E2E.userA.businessId);
      cleanup.push(() => deleteTestProject(project.id));

      const b = await createAuthedClient(E2E.userB);
      const res = await b.fetch(`/api/projects/${project.id}/generations`);
      if ([401, 403, 404].includes(res.status)) return;
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(Array.isArray(body)).toBe(true);
      expect(body).toHaveLength(0);
    },
  );
});
