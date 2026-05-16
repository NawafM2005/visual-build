// Covers TESTING.md section 30 (A11Y) — accessibility.
// Pragmatic structural checks; deeper audits (axe-core, VoiceOver, contrast)
// are flagged manual.

import { test, expect } from "../helpers/auth.fixture";

test.describe("A11Y — structural accessibility", () => {
  test("A11Y-005 address input has aria-autocomplete / expanded / controls", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const newBtn = asUserA.getByRole("button", { name: /^new$/i }).first();
    if (await newBtn.isVisible().catch(() => false)) await newBtn.click();
    const addressTab = asUserA.getByRole("tab", { name: /find by address/i }).first();
    await addressTab.waitFor({ state: "visible", timeout: 10_000 });
    await addressTab.click();
    const input = asUserA.locator("#address-lookup-input").first();
    await expect(input).toHaveAttribute("aria-autocomplete", "list");
    await expect(input).toHaveAttribute("aria-expanded", /(true|false)/);
    await expect(input).toHaveAttribute("aria-controls", /address/);
  });

  test("A11Y-006 dropdown items have role=option + aria-selected", async ({ asUserA }) => {
    test.skip(true, "Needs Maps quota — see ADDR-010/011");
    void asUserA;
  });

  test("A11Y-009 marketing images have alt text", async ({ page }) => {
    await page.goto("/");
    const imgs = await page.locator("img").elementHandles();
    let missing = 0;
    for (const h of imgs.slice(0, 20)) {
      const alt = await h.getAttribute("alt");
      if (alt === null) missing++;
    }
    expect(missing).toBe(0);
  });

  test.skip("A11Y-001/002 contrast — manual or axe-core integration", () => {});
  test.skip("A11Y-003 keyboard Tab reaches every interactive element — manual", () => {});
  test.skip("A11Y-004 visible focus ring on every focusable — visual / axe-core", () => {});
  test.skip("A11Y-007 cleanup modal focus trap — needs modal open", () => {});
  test.skip("A11Y-008 trash icon-only buttons have aria-label — check via DOM scan", () => {});
  test.skip("A11Y-010/011 VoiceOver reading order — manual", () => {});
  test.skip("A11Y-012 skip-to-content — document decision", () => {});
});
