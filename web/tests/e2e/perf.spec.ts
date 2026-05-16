// Covers TESTING.md section 29 (PERF) — performance.
// Deep perf is a manual + monitoring concern; these are lightweight smoke checks.

import { test, expect } from "../helpers/auth.fixture";

test.describe("PERF — page-level smoke", () => {
  test("PERF-003 no <Image fill> parent-position warnings on dashboard", async ({ asUserA }) => {
    const warnings: string[] = [];
    asUserA.on("console", (m) => {
      if (m.type() === "warning" && /Image with src.*fill/.test(m.text())) warnings.push(m.text());
    });
    await asUserA.goto("/dashboard");
    await asUserA.waitForLoadState("networkidle");
    expect(warnings).toEqual([]);
  });

  test("PERF-004 no LCP warnings on logos/hero", async ({ asUserA }) => {
    const warnings: string[] = [];
    asUserA.on("console", (m) => {
      if (m.type() === "warning" && /Largest Contentful Paint/.test(m.text())) warnings.push(m.text());
    });
    await asUserA.goto("/");
    await asUserA.waitForLoadState("networkidle");
    expect(warnings).toEqual([]);
  });

  test.skip("PERF-001/002 LCP < 2.5s on Slow 4G — needs throttling + lighthouse", () => {});
  test.skip("PERF-005 bundle size threshold — needs build artifact inspection", () => {});
  test.skip("PERF-006 generation overlay doesn't block scroll — manual", () => {});
  test.skip("PERF-007 50-project list scroll jank — needs fixture", () => {});
  test.skip("PERF-008 wasted autocomplete calls — covered by ADDR spec", () => {});
  test.skip("PERF-009 initial dashboard SQL ≤5 — covered by API/DB inspection", () => {});
  test.skip("PERF-010 share page no N+1 — covered by API/DB inspection", () => {});
});
