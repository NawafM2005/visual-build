// Covers TESTING.md section 19 (USE) — usage page & fair-use limit.

import { test, expect } from "../helpers/auth.fixture";

test.describe("USE — usage page", () => {
  test("USE-001 /usage shows this month's generation count", async ({ asUserA }) => {
    await asUserA.goto("/usage");
    await expect(asUserA.getByText(/\d+\s+generations?/i).first()).toBeVisible({ timeout: 5000 });
  });

  test("USE-002 plan shows unlimited (fair use), no hard cap", async ({ asUserA }) => {
    await asUserA.goto("/usage");
    const text = await asUserA.content();
    expect(text).toContain("Unlimited");
  });

  test.skip("USE-003 usage rolls up across employees — needs two users in same business", () => {});
  test.skip("USE-004 new gen increments count — covered by generation spec / DB inspection", () => {});
  test.skip("USE-005 hitting cap → 429 + banner — needs cap-bumping DB tweak", () => {});
  test.skip("USE-006 resets at midnight on 1st — needs date freeze / DB tweak", () => {});
  test.skip("USE-007 failed gens don't increment — covered indirectly", () => {});
  test.skip("USE-008 cancelled gens don't increment — covered indirectly", () => {});
});
