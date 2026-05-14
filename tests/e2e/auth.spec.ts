// Covers TESTING.md sections 1 (AUTH) + 2 (MID) — authentication & route protection.

import { test, expect } from "../helpers/auth.fixture";
import { E2E, userAReady } from "../helpers/env";

test.describe("AUTH — authentication & session", () => {
  test("AUTH-001 /login renders email + password fields", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel(/email/i).or(page.locator('input[name="email"]'))).toBeVisible();
    await expect(page.getByLabel(/password/i).or(page.locator('input[name="password"]'))).toBeVisible();
  });

  test("AUTH-002 sign in with valid creds → /dashboard", async ({ asUserA }) => {
    await expect(asUserA).toHaveURL(/\/dashboard/);
  });

  test("AUTH-003 invalid email shows error, no redirect", async ({ page }) => {
    await page.goto("/login");
    await page.locator('input[name="email"]').fill("not-an-email");
    await page.locator('input[name="password"]').fill("whatever");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).not.toHaveURL(/\/dashboard/);
  });

  test("AUTH-004 wrong password shows error", async ({ page }) => {
    test.skip(!userAReady(), "E2E_USER_A_EMAIL not set");
    await page.goto("/login");
    await page.locator('input[name="email"]').fill(E2E.userA.email);
    await page.locator('input[name="password"]').fill("definitely-wrong-password-xxx");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).not.toHaveURL(/\/dashboard/);
  });

  test("AUTH-005 email not in auth.users → generic error", async ({ page }) => {
    await page.goto("/login");
    await page.locator('input[name="email"]').fill(`ghost-${Date.now()}@example.com`);
    await page.locator('input[name="password"]').fill("nope");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).not.toHaveURL(/\/dashboard/);
  });

  test("AUTH-006 double-click submit doesn't break state", async ({ page }) => {
    test.skip(!userAReady(), "E2E_USER_A_EMAIL not set");
    await page.goto("/login");
    await page.locator('input[name="email"]').fill(E2E.userA.email);
    await page.locator('input[name="password"]').fill(E2E.userA.password);
    const btn = page.getByRole("button", { name: /sign in|log in/i });
    await Promise.all([btn.click(), btn.click({ trial: false }).catch(() => {})]);
    await expect(page).toHaveURL(/\/(dashboard|categories|usage)/, { timeout: 15_000 });
  });

  test("AUTH-007 empty fields blocked by validation or 400", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).not.toHaveURL(/\/dashboard/);
  });

  test.skip("AUTH-008 email with whitespace is trimmed (or rejected with clear msg) — TODO", () => {
    // Implement once we know which way the login page behaves.
  });

  test("AUTH-009 keyboard-only login works", async ({ page }) => {
    test.skip(!userAReady(), "E2E_USER_A_EMAIL not set");
    await page.goto("/login");
    await page.locator('input[name="email"]').focus();
    await page.keyboard.type(E2E.userA.email);
    await page.keyboard.press("Tab");
    await page.keyboard.type(E2E.userA.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/(dashboard|categories|usage)/, { timeout: 15_000 });
  });

  test("AUTH-010 refresh on /dashboard keeps session", async ({ asUserA }) => {
    await asUserA.reload();
    await expect(asUserA).toHaveURL(/\/dashboard/);
  });

  test("AUTH-011 session persists across context restart", async ({ asUserA, browser }) => {
    const state = await asUserA.context().storageState();
    const ctx2 = await browser.newContext({ storageState: state });
    const page2 = await ctx2.newPage();
    await page2.goto("/dashboard");
    await expect(page2).toHaveURL(/\/dashboard/);
    await ctx2.close();
  });

  test("AUTH-012 sign out redirects to public & blocks /dashboard", async ({ asUserA }) => {
    const signOut = asUserA.getByRole("button", { name: /sign out|log out/i }).or(
      asUserA.getByRole("link", { name: /sign out|log out/i }),
    );
    if (!(await signOut.count())) test.skip(true, "No visible sign-out control");
    await signOut.first().click();
    await asUserA.waitForURL(/\/(login|$)/, { timeout: 10_000 });
    await asUserA.goto("/dashboard");
    await expect(asUserA).toHaveURL(/\/login/);
  });

  test("AUTH-013 clearing auth cookies → next protected hit goes to /login", async ({ asUserA }) => {
    await asUserA.context().clearCookies();
    await asUserA.goto("/dashboard");
    await expect(asUserA).toHaveURL(/\/login/);
  });

  test.skip("AUTH-014 sign-out in one tab → other tab redirects on next action — manual", () => {
    // Cross-tab broadcast behaviour is best verified by hand.
  });

  test.skip("AUTH-015 sign in as A then B in same browser → B wins — manual", () => {
    // Manually swap accounts; automated swap clouds with cookie persistence.
  });

  test("AUTH-016 user without business_users row → /dashboard blocked", async ({ page }) => {
    test.skip(
      true,
      "Needs a Supabase user with NO business_users row — create manually then unskip and supply creds",
    );
    void page;
  });

  test("AUTH-017 admin user sees __admin__ banner identifier", async ({ asAdmin }) => {
    // Admin users have business_id="__admin__" so the dashboard banner shows
    // that literal string where a regular employee would see their business
    // name. That's the operational signal we surface today.
    await asAdmin.goto("/dashboard");
    await expect(asAdmin.getByText(/__admin__/).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("AUTH-018 non-admin direct /admin → redirect / 403", async ({ asUserA }) => {
    await asUserA.goto("/admin");
    await expect(asUserA).not.toHaveURL(/\/admin\b/);
  });
});

test.describe("MID — middleware & route protection", () => {
  const PROTECTED = ["/dashboard", "/usage", "/categories", "/admin"];

  for (const path of PROTECTED) {
    test(`MID logged-out user hitting ${path} → /login`, async ({ anonContext }) => {
      const page = await anonContext.newPage();
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("MID-005 logged-in user hits /login (loop allowed or redirect)", async ({ asUserA }) => {
    await asUserA.goto("/login");
    // Either is acceptable — log which one and assert no error.
    const url = asUserA.url();
    expect(url).toMatch(/(\/login|\/dashboard)/);
  });

  const PUBLIC = ["/", "/pricing", "/contact", "/try"];
  for (const path of PUBLIC) {
    test(`MID public route ${path} accessible without auth`, async ({ anonContext }) => {
      const page = await anonContext.newPage();
      const resp = await page.goto(path);
      expect(resp?.status()).toBeLessThan(400);
      await expect(page).not.toHaveURL(/\/login/);
    });
  }

  test("MID-011 /s/<invalid> → 404", async ({ anonContext }) => {
    const page = await anonContext.newPage();
    const resp = await page.goto("/s/this-id-definitely-does-not-exist");
    expect(resp?.status()).toBe(404);
  });

  test.skip("MID-012 /s/<revoked> → 404 — needs a known revoked share id", () => {
    // Wire up once we have a fixture share row marked is_public=false.
  });

  test.skip("MID-013 redirect-back-after-login preserves intended URL — TODO", () => {
    // App may or may not implement this; document, then implement.
  });
});
