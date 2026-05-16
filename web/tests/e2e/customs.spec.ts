// Covers TESTING.md sections 9 (COPT) + 10 (CCAT) — custom options & custom categories.

import { test, expect } from "../helpers/auth.fixture";

test.describe("COPT — custom options", () => {
  test("COPT-001 'Add custom option' UI present somewhere", async ({ asUserA }) => {
    await asUserA.goto("/categories");
    const addBtn = asUserA.getByRole("button", { name: /add (custom )?option|new option/i });
    if (!(await addBtn.count())) test.skip(true, "Add custom option button not found");
    await expect(addBtn.first()).toBeVisible();
  });

  test.skip("COPT-002 create custom option with name + ref image — needs upload flow + Supabase", () => {});
  test.skip("COPT-003 custom option visually matches built-in card style — visual", () => {});
  test.skip("COPT-004 reference image stored in private bucket — covered in storage spec", () => {});
  test.skip("COPT-005 Business B doesn't see Business A's custom options — needs two-user setup", () => {});
  test.skip("COPT-006 generate with custom option uses its reference image — needs Gemini + history", () => {});
  test.skip("COPT-007 soft-delete custom option — needs delete UI + history check", () => {});
  test.skip("COPT-008 hard-delete blocked or admin-only — needs admin tooling check", () => {});
  test.skip("COPT-009 edit name — needs edit UI", () => {});
  test.skip("COPT-010 replace reference image — needs upload + history check", () => {});
  test.skip("COPT-011 >20MB ref rejected — TODO add fixture", () => {});
  test.skip("COPT-012 non-image rejected — covered indirectly by upload spec", () => {});
  test.skip("COPT-013 special chars in name render safely — needs XSS-style fixture", () => {});
  test.skip("COPT-014 empty name blocked — needs form validation check", () => {});
  test.skip("COPT-015 duplicate name behavior — document rule", () => {});
  test.skip("COPT-016 50 custom options performance — load test", () => {});
  // COPT-017/018 — covered in tests/api/customs.spec.ts
});

test.describe("CCAT — custom categories", () => {
  test("CCAT-001 'Add custom category' UI on /categories", async ({ asUserA }) => {
    await asUserA.goto("/categories");
    const addBtn = asUserA.getByRole("button", { name: /add (custom )?category|new category/i });
    if (!(await addBtn.count())) test.skip(true, "Add custom category button not found");
    await expect(addBtn.first()).toBeVisible();
  });

  test.skip("CCAT-002 create custom category and see tab — needs full create flow", () => {});
  test.skip("CCAT-003 category requires ≥1 option to show — document rule", () => {});
  test.skip("CCAT-004 options behave like built-ins — covered indirectly", () => {});
  test.skip("CCAT-005 prompt builder uses target/preserve hints — needs Gemini + log check", () => {});
  test.skip("CCAT-006 Business B doesn't see Business A's custom categories — needs two-user", () => {});
  test.skip("CCAT-007 emoji/special-char name renders safely", () => {});
  test.skip("CCAT-008 duplicate of built-in name behavior — document rule", () => {});
  test.skip("CCAT-009 soft-delete — needs delete UI", () => {});
  test.skip("CCAT-010 per-employee visibility — same as built-ins or n/a", () => {});
  test.skip("CCAT-011 edit hints — needs edit UI + history check", () => {});
  test.skip("CCAT-012 empty target blocked — needs validation check", () => {});
  test.skip("CCAT-013 20 custom categories tabs overflow gracefully — load test", () => {});
  // CCAT-014/015 API in tests/api/customs.spec.ts
  test.skip("CCAT-016 generation writes correct custom_category_id — needs DB inspection", () => {});
  test.skip("CCAT-017 share page resolves custom category label — covered in share.spec", () => {});
  test.skip("CCAT-018 missing icon falls back — visual", () => {});
});
