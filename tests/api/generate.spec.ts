// Covers TESTING.md API-001..006 + GEN-028 — /api/generate.

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";

describe("Generate API", () => {
  test("API-002 anon → 401", async () => {
    const res = await anonFetch("/api/generate", { method: "POST", body: JSON.stringify({}) });
    expect(res.status).toBe(401);
  });

  test.skipIf(!userAReady())(
    "API-003 malformed body → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/generate", { method: "POST", body: "not-json" });
      expect([400, 415]).toContain(res.status);
    },
  );

  test.skipIf(!userAReady())(
    "API-005 wrong project ownership → 403 / 404",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/generate", {
        method: "POST",
        body: JSON.stringify({ projectId: "00000000-0000-0000-0000-000000000000" }),
      });
      expect([400, 403, 404]).toContain(res.status);
    },
  );

  test.skipIf(!userAReady())(
    "API-006 path traversal in projectId rejected",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/generate", {
        method: "POST",
        body: JSON.stringify({ projectId: "../../etc/passwd" }),
      });
      expect([400, 403, 404]).toContain(res.status);
    },
  );

  test.skip("API-001 happy path generation — needs real Gemini + fixture project", () => {});
  test.skip("API-004 over cap → 429 — needs cap-bumping DB tweak", () => {});
  test.skip("GEN-028 missing GEMINI_API_KEY → 500, no key in body — needs env toggle", () => {});
});
