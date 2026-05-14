// Covers TESTING.md API-007..013 — preprocess-image (auto-commit / preview / commit).

import { describe, test, expect } from "vitest";
import { anonFetch } from "./_helpers";
import { E2E, userAReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";

describe("Preprocess API", () => {
  test("anon → 401 (auto)", async () => {
    const res = await anonFetch("/api/preprocess-image", { method: "POST" });
    expect(res.status).toBe(401);
  });
  test("anon → 401 (preview)", async () => {
    const res = await anonFetch("/api/preprocess-image/preview", { method: "POST" });
    expect(res.status).toBe(401);
  });
  test("anon → 401 (commit)", async () => {
    const res = await anonFetch("/api/preprocess-image/commit", { method: "POST" });
    expect(res.status).toBe(401);
  });

  test.skipIf(!userAReady())(
    "auto: no image AND no projectId → 400",
    async () => {
      const a = await createAuthedClient(E2E.userA);
      const form = new FormData();
      const res = await a.fetch("/api/preprocess-image", { method: "POST", body: form });
      expect(res.status).toBe(400);
    },
  );

  test.skip("API-007 auto happy path — needs upload-image-as-form fixture + Gemini", () => {});
  test.skip("API-008 replace by projectId — needs fixture project", () => {});
  test.skip("API-009 both image and projectId behavior — document rule", () => {});
  test.skip("API-010 preview returns dataUrl + beforeUrl, no DB writes — needs DB inspection", () => {});
  test.skip("API-011 preview increments usage — needs DB inspection", () => {});
  test.skip("API-012 commit accepts preview's dataUrl + writes project — needs full flow", () => {});
  test.skip("API-013 commit does NOT double-charge usage — needs DB inspection", () => {});
});
