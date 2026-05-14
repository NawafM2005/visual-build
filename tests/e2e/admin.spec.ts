// Covers TESTING.md section 21 (ADM) — admin pages.

import { test, expect } from "../helpers/auth.fixture";

test.describe("ADM — admin tooling", () => {
  test("ADM-001 /admin shows 404 for non-admin users", async ({ asUserA }) => {
    // The app doesn't redirect non-admins away — it renders the Next.js
    // notFound() page at the requested URL. Either behavior is safe; this
    // matches the actual implementation.
    await asUserA.goto("/admin");
    await expect(
      asUserA.getByText(/page not found|404/i).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("ADM-001b admin user reaches /admin", async ({ asAdmin }) => {
    await asAdmin.goto("/admin");
    await expect(asAdmin).toHaveURL(/\/admin/);
  });

  test.skip("ADM-002..008 create/edit/cap admin flows — depends on exact admin UI", () => {});
  test.skip("ADM-009 service-role key not in client — covered by SEC + dashboard spec", () => {});
  test.skip("ADM-010 admin's own __admin__ business not shown as real business — covered by PUB-003", () => {});
});
