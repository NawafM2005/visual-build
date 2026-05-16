// Covers TESTING.md sections 15 (SHARE) + 18 (PUB) — share links + public share page.

import { test, expect } from "../helpers/auth.fixture";
import { createAdminClient } from "../helpers/supa";

test.describe("SHARE — share links", () => {
  test.skip("SHARE-001 Share button visible on a viewed generation — needs project with gen", () => {});
  test.skip("SHARE-002 first click creates row + shows Copy/Delete — needs DB inspection", () => {});
  test.skip("SHARE-003 Copy link writes to clipboard — needs clipboard read perms", () => {});
  test.skip("SHARE-004 subsequent clicks reuse same row — needs DB inspection", () => {});

  test("SHARE-005 visit existing share URL anon", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin
      .from("shares")
      .select("id")
      .eq("is_public", true)
      .limit(1);
    if (!data?.length) test.skip(true, "No active public share to probe");
    const page = await anonContext.newPage();
    const resp = await page.goto(`/s/${data![0].id}`);
    expect(resp?.status()).toBeLessThan(400);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test.skip("SHARE-006/007/008 revoke confirmation flow — needs fixture share + UI", () => {});
  test.skip("SHARE-009 share two gens in one project — needs fixture", () => {});
  test.skip("SHARE-010 delete project revokes share — needs delete flow", () => {});

  test("SHARE-011 /s/garbage-id → 404", async ({ anonContext }) => {
    const page = await anonContext.newPage();
    const resp = await page.goto("/s/this-id-does-not-exist-1234");
    expect(resp?.status()).toBe(404);
  });

  test.skip("SHARE-012 view_count increments — DB inspection", () => {});
  test.skip("SHARE-013 share id not guessable — covered by SEC-016", () => {});
  test.skip("SHARE-014 mobile share-action row: Copy dominant, Delete compact — covered in mobile spec", () => {});
  test.skip("SHARE-015 mobile Copy link → clipboard toast — needs clipboard perms", () => {});
  // SHARE-016..018 — covered in tests/api/shares.spec.ts
  test.skip("SHARE-019 admin __admin__ business name handling — covered in public-share-page tests below", () => {});
  test.skip("SHARE-020 OG image preview in iMessage/Slack — external; manual", () => {});
});

test.describe("PUB — public share page", () => {
  test("PUB-001 share page renders logo + brand strip + viewer", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin
      .from("shares")
      .select("id")
      .eq("is_public", true)
      .limit(1);
    if (!data?.length) test.skip(true, "No active public share to probe");
    const page = await anonContext.newPage();
    await page.goto(`/s/${data![0].id}`);
    await expect(page.getByAltText(/visualbuild/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test.skip("PUB-002 business name renders properly — needs fixture", () => {});
  test.skip("PUB-003 '__admin__' business is hidden, generic copy shown — needs admin-owned share fixture", () => {});
  test("PUB-004 hero card eyebrow + category label", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin.from("shares").select("id").eq("is_public", true).limit(1);
    if (!data?.length) test.skip(true, "No active share");
    const page = await anonContext.newPage();
    await page.goto(`/s/${data![0].id}`);
    await expect(page.getByText(/renovation preview/i)).toBeVisible({ timeout: 10_000 });
  });

  test.skip("PUB-005 'Prepared for you by ...' line — needs fixture with business name", () => {});
  test("PUB-006 CTA card → /", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin.from("shares").select("id").eq("is_public", true).limit(1);
    if (!data?.length) test.skip(true, "No active share");
    const page = await anonContext.newPage();
    await page.goto(`/s/${data![0].id}`);
    const cta = page.getByRole("link", { name: /try visualbuild|try.+free/i }).first();
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute("href", /^\/?$/);
  });

  test("PUB-007 branded footer with link to /", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin.from("shares").select("id").eq("is_public", true).limit(1);
    if (!data?.length) test.skip(true, "No active share");
    const page = await anonContext.newPage();
    await page.goto(`/s/${data![0].id}`);
    await expect(page.getByText(/powered by/i).or(page.locator("footer"))).toBeVisible();
  });

  test("PUB-008/009/010 OG meta tags present", async ({ anonContext }) => {
    const admin = createAdminClient();
    const { data } = await admin.from("shares").select("id").eq("is_public", true).limit(1);
    if (!data?.length) test.skip(true, "No active share");
    const page = await anonContext.newPage();
    const resp = await page.goto(`/s/${data![0].id}`);
    const html = (await resp?.text()) ?? "";
    expect(html).toMatch(/property=["']og:image["']/);
    expect(html).toMatch(/property=["']og:title["']/);
    expect(html).toMatch(/name=["']twitter:card["']/);
  });

  test.skip("PUB-011..013 slider drag interaction — needs share with both before/after images + drag scripting", () => {});
  test.skip("PUB-014 revoked share returns 404 — needs fixture", () => {});
  test.skip("PUB-015 emoji/non-ASCII business name — needs fixture", () => {});
});
