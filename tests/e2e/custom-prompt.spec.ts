// Covers TESTING.md section 8 (PROMPT) — Custom Prompt mode.

import { test } from "../helpers/auth.fixture";
import { E2E } from "../helpers/env";

test.describe("PROMPT — custom prompt mode", () => {
  test.skip("PROMPT-001 Custom prompt option in every category — visual + data-driven", () => {});
  test.skip("PROMPT-002 selecting opens textarea — needs project loaded", () => {});
  test.skip("PROMPT-003 empty prompt disables Generate — needs UI inspection", () => {});
  test.skip("PROMPT-004 5-char prompt behavior — document min length rule", () => {});
  test.skip("PROMPT-005 5000-char prompt → truncated or rejected — needs UI inspection", () => {});
  test.skip("PROMPT-006 prompt with newlines/emoji preserved — needs Gemini call inspection", () => {});
  test.skip("PROMPT-007 injection attempt doesn't break system prompt — needs live Gemini + log inspection", () => {});
  test.skip("PROMPT-008 optional reference image — needs project loaded + Gemini", () => {});
  test.skip("PROMPT-009 prompt persists in history — needs generation row inspection", () => {});
  test.skip("PROMPT-010 custom prompt on custom category — needs custom category fixture", () => {});
  test.skip("PROMPT-011 custom prompt counts 1 against cap — covered by usage spec", () => {});
  test.skip("PROMPT-012 safety-triggered prompt returns friendly error — needs live Gemini policy hit", () => {});
  test.skip("PROMPT-013 driveway grass/border preserved — visual regression", () => {});
  test.skip("PROMPT-014 neighbor houses untouched — visual regression", () => {});

  test.beforeEach(() => {
    if (E2E.skipRealAi) test.skip(true, "SKIP_REAL_AI=1 — these all need live Gemini");
  });
});
