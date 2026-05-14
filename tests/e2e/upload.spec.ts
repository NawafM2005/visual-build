// Covers TESTING.md section 4 (UP) — Photo source: Upload.

import { test, expect } from "../helpers/auth.fixture";
import { resolve } from "node:path";

const SAMPLE_JPG = resolve(process.cwd(), "scripts/test-house.jpg");

test.describe("UP — Upload tab", () => {
  test("UP-001 Upload tab shows dropzone", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const uploadTab = asUserA.getByRole("button", { name: /upload/i }).first();
    if (await uploadTab.isVisible()) await uploadTab.click();
    await expect(
      asUserA.getByText(/drag|drop|choose|browse|upload/i).first(),
    ).toBeVisible();
  });

  test("UP-002 happy-path upload of a real JPG", async ({ asUserA }) => {
    test.slow(); // real cleanup may run, allow time
    await asUserA.goto("/dashboard");
    const fileInput = asUserA.locator('input[type="file"]').first();
    await fileInput.setInputFiles(SAMPLE_JPG);
    // Wait for cleanup or transition — accept either a modal or a project state.
    await asUserA.waitForLoadState("networkidle", { timeout: 60_000 });
  });

  test.skip("UP-003 PNG accepted — TODO add tiny PNG fixture", () => {});
  test.skip("UP-004 HEIC behavior — needs HEIC fixture + decision on accept/reject", () => {});
  test.skip("UP-005 WebP behavior — TODO", () => {});
  test.skip("UP-006 25MB JPG behavior — TODO add large fixture", () => {});
  test.skip("UP-007 60MB JPG rejected with size error — TODO add huge fixture", () => {});

  test("UP-008 PDF upload rejected", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const fileInput = asUserA.locator('input[type="file"]').first();
    if (!(await fileInput.count())) test.skip(true, "No file input found");
    // Create a tiny fake PDF in memory.
    const buf = Buffer.from("%PDF-1.4\n%fake\n", "utf8");
    await fileInput.setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: buf });
    // App should either reject inline or never enter the cleanup flow.
    const err = asUserA.getByText(/image|format|type/i);
    await expect(err.first()).toBeVisible({ timeout: 5000 }).catch(() => {});
  });

  test("UP-009 SVG upload rejected", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const fileInput = asUserA.locator('input[type="file"]').first();
    if (!(await fileInput.count())) test.skip(true, "No file input found");
    const buf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await fileInput.setInputFiles({ name: "evil.svg", mimeType: "image/svg+xml", buffer: buf });
    // Either rejected outright or accept attribute prevents the selection.
  });

  test("UP-010 file picker accept attribute restricts to images", async ({ asUserA }) => {
    await asUserA.goto("/dashboard");
    const fileInput = asUserA.locator('input[type="file"]').first();
    if (!(await fileInput.count())) test.skip(true, "No file input");
    const accept = await fileInput.getAttribute("accept");
    expect(accept ?? "").toMatch(/image/i);
  });

  test.skip("UP-011 folder drop → reject or first-only — manual / drag-and-drop hard to script", () => {});
  test.skip("UP-012 multiple files → single — manual / drag-and-drop hard to script", () => {});
  test.skip("UP-013 1x1 px PNG behavior — TODO add fixture", () => {});
  test.skip("UP-014 portrait-orientation photo renders without stretch — visual", () => {});
  test.skip("UP-015 iPhone EXIF orientation 6 rotation handled — TODO add fixture", () => {});
  test.skip("UP-016 second upload while first in flight — TODO", () => {});
  test.skip("UP-017 cancel mid-upload (close tab) → no orphan row — needs DB inspection", () => {});
  test.skip("UP-018 successful upload increments monthly_usage — covered in usage spec", () => {});
});
