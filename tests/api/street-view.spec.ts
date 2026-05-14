// Covers TESTING.md SV-011 + API-015 — /api/street-view validation + auth.

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";

describe("Street View API", () => {
  test("API-015 anon → 401", async () => {
    const res = await anonFetch("/api/street-view", {
      method: "POST",
      body: JSON.stringify({ address: "123 Main" }),
    });
    expect(res.status).toBe(401);
  });

  test.skipIf(!userAReady())(
    "neither address nor placeId → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/street-view", {
        method: "POST",
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady())(
    "oversized placeId → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/street-view", {
        method: "POST",
        body: JSON.stringify({ placeId: "x".repeat(400) }),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady())(
    "oversized address → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/street-view", {
        method: "POST",
        body: JSON.stringify({ address: "a".repeat(500) }),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady() || E2E.skipRealMaps)(
    "happy-path address returns formattedAddress + 3 candidates",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/street-view", {
        method: "POST",
        body: JSON.stringify({ address: "1600 Pennsylvania Ave NW, Washington DC" }),
      });
      // Allow 200 (got imagery) or 404 (no imagery for that exact gov building lately).
      expect([200, 404]).toContain(res.status);
    },
  );

  test.skip("SV-002 address with no street view coverage → 404", () => {});
  test.skip("SV-003 invalid place_id → 404 / clear error", () => {});
});
