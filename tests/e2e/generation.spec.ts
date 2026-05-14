// Covers TESTING.md sections 11 (GEN) + 12 (HIST) — generation flow + history.

import { test } from "../helpers/auth.fixture";
import { E2E } from "../helpers/env";

test.describe("GEN — Gemini generation flow", () => {
  test.beforeEach(() => {
    if (E2E.skipRealAi) test.skip(true, "SKIP_REAL_AI=1 — generation tests need live Gemini");
  });

  test.skip("GEN-001 happy path: photo + category + option → result — needs project + Gemini", () => {});
  test.skip("GEN-002 completes 15-40s, elapsed timer visible — needs project + Gemini", () => {});
  test.skip("GEN-003 progress bar fills ~95% — visual", () => {});
  test.skip("GEN-004 successful gen increments monthly_usage atomically — covered by usage spec", () => {});
  test.skip("GEN-005 writes generations row — covered by API spec", () => {});
  test.skip("GEN-006 file lands in generations/<projectId>/<id>.jpg — covered by storage spec", () => {});
  test.skip("GEN-007 generated image preserves aspect ratio — visual / metadata", () => {});
  test.skip("GEN-008 plausible visual edit — subjective", () => {});
  test.skip("GEN-009 503/UNAVAILABLE → friendly model-busy msg — needs Gemini outage simulation", () => {});
  test.skip("GEN-010 >110s timeout → MODEL_TIMEOUT — needs slow-network or fake-model harness", () => {});
  test.skip("GEN-011 client cancel mid-flight → 499, no DB row — needs DB inspection", () => {});
  test.skip("GEN-012 text-only Gemini response → 502 — needs fake-model harness", () => {});
  test.skip("GEN-013 corrupted image response — needs fake-model harness", () => {});
  test.skip("GEN-014 safety block → friendly msg — needs Gemini policy hit", () => {});
  test.skip("GEN-015 over cap → 429 + banner — covered by usage spec", () => {});
  test.skip("GEN-016 second gen while first in flight — document expected behavior", () => {});
  test.skip("GEN-017 generate then delete project — document expected behavior", () => {});
  test.skip("GEN-018 generate with custom option — needs custom option fixture", () => {});
  test.skip("GEN-019 generate with custom prompt — needs prompt UI", () => {});
  test.skip("GEN-020 generate with custom prompt + ref image — needs both", () => {});
  test.skip("GEN-021 generate on custom category — needs custom category fixture", () => {});
  test.skip("GEN-022 driveway preserves grass/border/inlays — visual regression", () => {});
  test.skip("GEN-023 roof leaves walls/driveway/neighbors alone — visual regression", () => {});
  test.skip("GEN-024 front door leaves frame paint alone — visual regression", () => {});
  test.skip("GEN-025 garage door leaves neighbor siding alone — visual regression", () => {});
  test.skip("GEN-026 windows leave siding texture alone — visual regression", () => {});
  test.skip("GEN-027 generate on cleaned street view yields acceptable quality — subjective", () => {});
  test.skip("GEN-028 missing GEMINI_API_KEY → 500, no key leak — covered by API spec", () => {});
  test.skip("GEN-029 GEMINI_IMAGE_MODEL env override respected — needs env toggle", () => {});
  test.skip("GEN-030 model name with whitespace is trimmed — covered by gemini.ts test", () => {});
});

test.describe("HIST — generation history", () => {
  test.skip("HIST-001 project page shows generation timeline — needs project with multiple gens", () => {});
  test.skip("HIST-002 clicking a past gen loads its before/after — needs fixture", () => {});
  test.skip("HIST-003 Cleanup button hides when viewing past gen — needs fixture", () => {});
  test.skip("HIST-004 past gen shows category/option/timestamp — needs fixture", () => {});
  test.skip("HIST-005 generation under soft-deleted option still renders — needs delete + history", () => {});
  test.skip("HIST-006 generation under deleted category still renders — needs delete + history", () => {});
  test.skip("HIST-007 delete generation removes file + revokes share — needs UI + API", () => {});
  test.skip("HIST-008 large history paginates/virtualizes — load test", () => {});
  test.skip("HIST-009 cross-project generationId is rejected — covered by API spec", () => {});
  test.skip("HIST-010 refresh on viewed past gen preserves view — needs fixture + DASH-003 decision", () => {});
});
