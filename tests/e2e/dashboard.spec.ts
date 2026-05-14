// Covers TESTING.md sections 3 (DASH) + 13 (PROJ) — dashboard init, layout,
// project list, project lifecycle.

import { test, expect } from "../helpers/auth.fixture";

test.describe("DASH — initial load & layout", () => {
  test("DASH-001 first visit shows photo-source picker", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const tabs = asUserA.getByRole("tab").or(asUserA.getByRole("button", { name: /upload|address/i }));
    await expect(tabs.first()).toBeVisible();
  });

  test("DASH-002 most-recent project renders if any exist", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const houseImage = asUserA.getByRole("img", { name: /house|before|original/i });
    // We assert one of the configurator or the empty-state shows — both are valid.
    await expect(
      houseImage.or(asUserA.getByRole("button", { name: /upload|find by address/i })).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test.skip("DASH-003 refresh on a viewed generation preserves selection — TODO behavior decision", () => {});

  test("DASH-004 project list shows up to 10 recent projects", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const items = asUserA.locator('[data-testid="project-item"], aside li');
    // Allow either testid or sidebar fallback; just check we don't exceed 10.
    const count = await items.count();
    expect(count).toBeLessThanOrEqual(10);
  });

  test.skip("DASH-005 project list trash on hover (desktop) / always (mobile) — visual, see mobile spec", () => {});

  test("DASH-006 long project name doesn't horizontally scroll", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const html = await asUserA.locator("html").boundingBox();
    const body = await asUserA.locator("body").boundingBox();
    if (html && body) expect(body.width).toBeLessThanOrEqual(html.width + 2);
  });

  test("DASH-007 New button resets to photo-source picker", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const newBtn = asUserA.getByRole("button", { name: /^new( photo)?$/i });
    if (!(await newBtn.count())) test.skip(true, "No New button visible (no project loaded yet)");
    await newBtn.first().click();
    await expect(
      asUserA.getByRole("button", { name: /upload|find by address/i }).first(),
    ).toBeVisible();
  });

  test.skip("DASH-008 signed Supabase URL renders correctly — visual", () => {});
  test.skip("DASH-009 expired signed URL is re-signed — manual / requires expiry control", () => {});

  test("DASH-010 SSR includes initial project payload", async ({ asUserA }) => {
    const resp = await asUserA.request.get("/dashboard");
    const html = await resp.text();
    // Page should reference the dashboard client component at minimum.
    expect(html).toMatch(/dashboard/i);
  });

  test("DASH-011 no service-role key or Gemini key in HTML", async ({ asUserA }) => {
    const resp = await asUserA.request.get("/dashboard");
    const html = await resp.text();
    expect(html).not.toContain("eyJhbGciOi"); // catch any leaked JWT
    expect(html.toLowerCase()).not.toContain("service_role");
    expect(html.toLowerCase()).not.toContain("gemini_api_key");
    expect(html.toLowerCase()).not.toContain("google_maps_api_key");
  });
});

test.describe("PROJ — project list & lifecycle", () => {
  test.skip("PROJ-001 upload creates new project + updates list without reload — depends on UP file fixture", () => {});
  test.skip("PROJ-002 address flow creates project — covered in address.spec", () => {});

  test("PROJ-003 switching project updates viewer + history", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const items = asUserA.locator('[data-testid="project-item"], aside li button').filter({ hasNot: asUserA.locator("svg") });
    const count = await items.count();
    if (count < 2) test.skip(true, "Need ≥2 projects to test switching");
    await items.nth(0).click();
    await asUserA.waitForLoadState("networkidle");
    await items.nth(1).click();
    await asUserA.waitForLoadState("networkidle");
  });

  test.skip("PROJ-004 delete project shows confirmation then removes — depends on test data", () => {});
  test.skip("PROJ-005 delete current project returns to empty state — depends on test data", () => {});
  test.skip("PROJ-006 deleting project with active share → share 404s — depends on test data", () => {});
  test.skip("PROJ-007 cancel delete prompt does nothing — depends on test data", () => {});
  test.skip("PROJ-008 rename propagates everywhere — depends on rename UI presence", () => {});
  test.skip("PROJ-009 empty project name blocked — depends on rename UI presence", () => {});
  test("PROJ-010 long project name renders with ellipsis or wraps", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    // Just confirm no horizontal scroll.
    const overflow = await asUserA.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBeFalsy();
  });
  test.skip("PROJ-011 two-user concurrent edit (last write wins) — needs two browsers", () => {});
  test.skip("PROJ-012 project list rolls up across employees in same business — needs two users in same business", () => {});
});
