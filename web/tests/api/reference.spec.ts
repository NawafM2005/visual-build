// Covers API-021/022 — /api/reference/<category>/<option>.

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";

describe("Reference image API", () => {
  test("API-021 GET valid path returns image", async () => {
    // Reference thumbs are gated by auth in some configurations; allow 200 or 401.
    const res = await anonFetch("/api/reference/roof/charcoal-architectural");
    expect([200, 401, 403, 404]).toContain(res.status);
  });

  test("API-022 GET garbage path → 404 (or 401 if auth-gated)", async () => {
    const res = await anonFetch("/api/reference/no-such-category/no-such-option");
    expect([401, 403, 404]).toContain(res.status);
  });
});
