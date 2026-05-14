// Covers TESTING.md cross-cutting: every API route returns 401 when unauthed.

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";

const ROUTES_REQUIRING_AUTH: { path: string; method: string; body?: object }[] = [
  { path: "/api/generate", method: "POST", body: {} },
  { path: "/api/preprocess-image", method: "POST", body: {} },
  { path: "/api/preprocess-image/preview", method: "POST", body: {} },
  { path: "/api/preprocess-image/commit", method: "POST", body: {} },
  { path: "/api/places-autocomplete", method: "POST", body: { input: "abc" } },
  { path: "/api/street-view", method: "POST", body: { address: "123 Main" } },
  { path: "/api/shares", method: "POST", body: {} },
  { path: "/api/custom-options", method: "POST", body: {} },
  { path: "/api/custom-categories", method: "POST", body: {} },
  { path: "/api/visibility/category", method: "POST", body: {} },
  { path: "/api/visibility/option", method: "POST", body: {} },
];

describe("Auth gates — unauthenticated requests return 401", () => {
  for (const { path, method, body } of ROUTES_REQUIRING_AUTH) {
    test(`${method} ${path} → 401`, async () => {
      const res = await anonFetch(path, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      });
      expect([401, 403]).toContain(res.status);
    });
  }
});
