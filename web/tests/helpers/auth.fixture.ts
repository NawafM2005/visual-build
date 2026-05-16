// Playwright auth fixture. Reuses storage state across tests so we only
// hit /login once per worker. To use:
//
//   import { test, expect } from "../helpers/auth.fixture";
//   test("DASH-001 ...", async ({ asUserA }) => { ... });

import { test as base, expect, Page, BrowserContext } from "@playwright/test";
import { E2E, userAReady, userBReady, adminReady } from "./env";

type Fixtures = {
  asUserA: Page;
  asUserB: Page;
  asAdmin: Page;
  anonContext: BrowserContext;
};

async function signIn(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto("/login");
  // Fields can be either labelled or have name="email"/"password" — try both.
  const emailField = page.getByLabel(/email/i).or(page.locator('input[name="email"]')).first();
  const passField = page.getByLabel(/password/i).or(page.locator('input[name="password"]')).first();
  await emailField.fill(email);
  await passField.fill(password);
  await page
    .getByRole("button", { name: /sign in|log in/i })
    .first()
    .click();
  await page.waitForURL(/\/(dashboard|categories|usage|admin)/, {
    timeout: 15_000,
  });
}

export const test = base.extend<Fixtures>({
  asUserA: async ({ browser }, use, testInfo) => {
    if (!userAReady()) testInfo.skip(true, "E2E_USER_A_EMAIL/PASSWORD not set");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signIn(page, E2E.userA.email, E2E.userA.password);
    await use(page);
    await ctx.close();
  },

  asUserB: async ({ browser }, use, testInfo) => {
    if (!userBReady()) testInfo.skip(true, "E2E_USER_B_EMAIL/PASSWORD not set");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signIn(page, E2E.userB.email, E2E.userB.password);
    await use(page);
    await ctx.close();
  },

  asAdmin: async ({ browser }, use, testInfo) => {
    if (!adminReady()) testInfo.skip(true, "E2E_ADMIN_EMAIL/PASSWORD not set");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signIn(page, E2E.admin.email, E2E.admin.password);
    await use(page);
    await ctx.close();
  },

  anonContext: async ({ browser }, use) => {
    const ctx = await browser.newContext();
    await use(ctx);
    await ctx.close();
  },
});

export { expect };
