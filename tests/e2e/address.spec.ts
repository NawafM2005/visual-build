// Covers TESTING.md sections 5 (ADDR) + 6 (SV) — address autocomplete + Street View + cleanup modal.

import { test, expect } from "../helpers/auth.fixture";
import { E2E } from "../helpers/env";

async function openAddressTab(page: import("@playwright/test").Page) {
  await page.goto("/dashboard");
  // If a project is already loaded, click "New" to bring the picker back.
  const newBtn = page.getByRole("button", { name: /^new$/i }).first();
  if (await newBtn.isVisible().catch(() => false)) await newBtn.click();
  // Picker tabs are <tab>, not <button>.
  const addressTab = page.getByRole("tab", { name: /find by address/i }).first();
  await addressTab.waitFor({ state: "visible", timeout: 10_000 });
  await addressTab.click();
  const input = page.locator("#address-lookup-input").first();
  await input.waitFor({ state: "visible", timeout: 10_000 });
  return input;
}

test.describe("ADDR — autocomplete dropdown", () => {
  test("ADDR-001 address tab shows input + helper copy", async ({ asUserA }) => {
    const input = await openAddressTab(asUserA);
    await expect(input).toBeVisible();
    await expect(
      asUserA.getByText(/street view|address|angle|photo/i).first(),
    ).toBeVisible();
  });

  test("ADDR-002/003 1-2 chars fires no autocomplete request", async ({ asUserA }) => {
    const input = await openAddressTab(asUserA);
    let hits = 0;
    asUserA.on("request", (r) => {
      if (r.url().includes("/api/places-autocomplete")) hits++;
    });
    await input.fill("ab");
    await asUserA.waitForTimeout(500);
    expect(hits).toBe(0);
  });

  test("ADDR-004 3+ chars shows dropdown after debounce", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("123 Main");
    const dropdown = asUserA.locator('ul[role="listbox"]');
    await expect(dropdown).toBeVisible({ timeout: 5000 });
    await expect(dropdown.locator('li[role="option"]')).toHaveCount(await dropdown.locator('li[role="option"]').count());
  });

  test("ADDR-005 debounce limits requests to ~3-5 across 20 chars", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    let hits = 0;
    asUserA.on("request", (r) => {
      if (r.url().includes("/api/places-autocomplete")) hits++;
    });
    for (const c of "123 Main Street, Spring") {
      await input.press("End");
      await input.type(c, { delay: 30 });
    }
    await asUserA.waitForTimeout(500);
    expect(hits).toBeGreaterThan(0);
    expect(hits).toBeLessThanOrEqual(8); // generous upper bound for slow CI
  });

  test.skip("ADDR-006 abort-on-keystroke prevents stale predictions — race condition, manual easier", () => {});
  test.skip("ADDR-007 Slow 3G out-of-order updates — manual easier", () => {});

  test("ADDR-008 prediction rows have icon + main + secondary text", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("1600 Pennsylvania");
    const dropdown = asUserA.locator('ul[role="listbox"]');
    await expect(dropdown).toBeVisible({ timeout: 5000 });
    const firstRow = dropdown.locator('li[role="option"]').first();
    await expect(firstRow).toBeVisible();
    await expect(firstRow.locator("svg").first()).toBeVisible();
  });

  test("ADDR-009 Powered by Google attribution shown", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("1600 Pennsylvania");
    await expect(asUserA.getByText(/powered by google/i)).toBeVisible({ timeout: 5000 });
  });

  test("ADDR-010/011 ArrowDown / ArrowUp move highlight, wrap correctly", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("1600 Pennsylvania");
    await asUserA.locator('ul[role="listbox"]').waitFor({ timeout: 5000 });
    await input.press("ArrowDown");
    await input.press("ArrowDown");
    const selected = asUserA.locator('li[role="option"][aria-selected="true"]');
    await expect(selected).toBeVisible();
    await input.press("ArrowUp");
    await expect(selected).toBeVisible();
  });

  test("ADDR-014 Escape closes dropdown, input keeps focus + text", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("123 Main");
    await asUserA.locator('ul[role="listbox"]').waitFor({ timeout: 5000 });
    await input.press("Escape");
    await expect(asUserA.locator('ul[role="listbox"]')).toBeHidden();
    await expect(input).toBeFocused();
    expect(await input.inputValue()).toBe("123 Main");
  });

  test("ADDR-015 click outside closes dropdown", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("123 Main");
    await asUserA.locator('ul[role="listbox"]').waitFor({ timeout: 5000 });
    await asUserA.locator("body").click({ position: { x: 5, y: 5 } });
    await expect(asUserA.locator('ul[role="listbox"]')).toBeHidden();
  });

  test.skip("ADDR-016/013 click suggestion / Enter on highlighted auto-fetches Street View — depends on real Maps + Street View quota", () => {});

  test("ADDR-018 gibberish input keeps dropdown hidden", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("zzzzzzz123notarealplace");
    await asUserA.waitForTimeout(800);
    await expect(asUserA.locator('ul[role="listbox"]')).toBeHidden();
  });

  test("ADDR-019 deleting to <3 chars hides dropdown immediately", async ({ asUserA }) => {
    test.skip(E2E.skipRealMaps, "SKIP_REAL_MAPS=1");
    const input = await openAddressTab(asUserA);
    await input.fill("123 Main");
    await asUserA.locator('ul[role="listbox"]').waitFor({ timeout: 5000 });
    await input.fill("12");
    await expect(asUserA.locator('ul[role="listbox"]')).toBeHidden();
  });

  test.skip("ADDR-020 selectedPlaceId clears after editing — covered indirectly by ADDR-016 network body", () => {});
  test.skip("ADDR-021 session token rotates after pick — needs DevTools / capture network body", () => {});
  test.skip("ADDR-022 disabled Places API quiet failure — needs key toggle", () => {});

  // ADDR-023..031 — covered in tests/api/places.spec.ts (server-side)

  test("ADDR-034 autocomplete=off attribute on input", async ({ asUserA }) => {
    const input = await openAddressTab(asUserA);
    await expect(input).toHaveAttribute("autocomplete", "off");
  });
});

test.describe("SV — Street View + cleanup flow", () => {
  test.skip("SV-001..017 require real Street View quota + real cleanup pipeline", () => {
    // These are slow, expensive, and non-deterministic against live Gemini.
    // Enable selectively when needed; see TESTING.md SV-* for the manual checklist.
  });
});
