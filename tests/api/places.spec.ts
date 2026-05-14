// Covers TESTING.md ADDR-023..031 — /api/places-autocomplete validation + auth.

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";

describe("Places autocomplete API", () => {
  test("ADDR-023 anon → 401", async () => {
    const res = await anonFetch("/api/places-autocomplete", {
      method: "POST",
      body: JSON.stringify({ input: "abc" }),
    });
    expect(res.status).toBe(401);
  });

  test.skipIf(!userAReady())(
    "ADDR-025 empty input → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/places-autocomplete", {
        method: "POST",
        body: JSON.stringify({ input: "" }),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady())(
    "ADDR-026 input < 3 chars → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/places-autocomplete", {
        method: "POST",
        body: JSON.stringify({ input: "ab" }),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady())(
    "ADDR-027 input > 250 chars → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/places-autocomplete", {
        method: "POST",
        body: JSON.stringify({ input: "a".repeat(300) }),
      });
      expect(res.status).toBe(400);
    },
  );

  test.skipIf(!userAReady())(
    "ADDR-028 oversized sessionToken either ignored or 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/places-autocomplete", {
        method: "POST",
        body: JSON.stringify({ input: "abc", sessionToken: "x".repeat(10_000) }),
      });
      expect([200, 400]).toContain(res.status);
    },
  );

  test.skip("ADDR-029 OVER_QUERY_LIMIT → 429 — needs Google to actually throttle", () => {});
  test.skip("ADDR-030 maps.googleapis.com unreachable → 502 — needs DNS-level block", () => {});
  test.skip("ADDR-031 missing GOOGLE_MAPS_API_KEY → 500 — needs env toggle", () => {});

  test.skipIf(!userAReady() || E2E.skipRealMaps)(
    "Happy path authed call returns 200 + predictions array",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const res = await a.fetch("/api/places-autocomplete", {
        method: "POST",
        body: JSON.stringify({ input: "1600 Pennsylvania" }),
      });
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(Array.isArray(json.predictions)).toBe(true);
    },
  );
});
