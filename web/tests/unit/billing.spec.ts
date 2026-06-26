// White-box unit tests for the trial/subscription access logic.
// Pure functions, no server, no DB — deterministic via fake timers.

import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import { accessState, hasActiveAccess, trialDaysLeft } from "@/lib/billing";

// Freeze "now" so trial-boundary math is deterministic.
const NOW = new Date("2026-06-22T12:00:00.000Z");
const iso = (msFromNow: number) => new Date(NOW.getTime() + msFromNow).toISOString();
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterAll(() => {
  vi.useRealTimers();
});

describe("accessState", () => {
  test("active is active regardless of trial date (future, past, or null)", () => {
    expect(accessState({ subscription_status: "active", trial_ends_at: iso(DAY) })).toBe("active");
    expect(accessState({ subscription_status: "active", trial_ends_at: iso(-DAY) })).toBe("active");
    expect(accessState({ subscription_status: "active", trial_ends_at: null })).toBe("active");
  });

  test("canceled is canceled regardless of trial date", () => {
    expect(accessState({ subscription_status: "canceled", trial_ends_at: iso(DAY) })).toBe("canceled");
    expect(accessState({ subscription_status: "canceled", trial_ends_at: null })).toBe("canceled");
  });

  test("trialing with a future end is trialing", () => {
    expect(accessState({ subscription_status: "trialing", trial_ends_at: iso(DAY) })).toBe("trialing");
    expect(accessState({ subscription_status: "trialing", trial_ends_at: iso(1) })).toBe("trialing");
  });

  test("trialing with a past end is expired", () => {
    expect(accessState({ subscription_status: "trialing", trial_ends_at: iso(-1) })).toBe("expired");
    expect(accessState({ subscription_status: "trialing", trial_ends_at: iso(-DAY) })).toBe("expired");
  });

  test("trialing with end exactly == now is expired (strict <)", () => {
    expect(accessState({ subscription_status: "trialing", trial_ends_at: iso(0) })).toBe("expired");
  });

  test("trialing with a null/missing end is expired", () => {
    expect(accessState({ subscription_status: "trialing", trial_ends_at: null })).toBe("expired");
    expect(accessState({ subscription_status: "trialing", trial_ends_at: undefined })).toBe("expired");
  });

  test("missing status defaults to trialing semantics", () => {
    expect(accessState({ subscription_status: undefined, trial_ends_at: iso(DAY) })).toBe("trialing");
    expect(accessState({ subscription_status: null, trial_ends_at: iso(-DAY) })).toBe("expired");
    expect(accessState({ subscription_status: undefined, trial_ends_at: null })).toBe("expired");
  });

  test("unknown status (defensive) is treated like trialing, not granted access outright", () => {
    // The webhook never writes this, but a stray value must not silently grant access.
    expect(accessState({ subscription_status: "past_due", trial_ends_at: iso(-DAY) })).toBe("expired");
    expect(accessState({ subscription_status: "past_due", trial_ends_at: iso(DAY) })).toBe("trialing");
  });

  test("malformed trial_ends_at string → NaN compare → expired", () => {
    expect(accessState({ subscription_status: "trialing", trial_ends_at: "not-a-date" })).toBe("expired");
  });
});

describe("hasActiveAccess", () => {
  test("true for active and for an in-window trial", () => {
    expect(hasActiveAccess({ subscription_status: "active", trial_ends_at: null })).toBe(true);
    expect(hasActiveAccess({ subscription_status: "trialing", trial_ends_at: iso(DAY) })).toBe(true);
  });

  test("false for expired trial, canceled, and missing data", () => {
    expect(hasActiveAccess({ subscription_status: "trialing", trial_ends_at: iso(-DAY) })).toBe(false);
    expect(hasActiveAccess({ subscription_status: "canceled", trial_ends_at: iso(DAY) })).toBe(false);
    expect(hasActiveAccess({ subscription_status: undefined, trial_ends_at: undefined })).toBe(false);
  });

  test("fails closed: an empty object has no access", () => {
    expect(hasActiveAccess({ subscription_status: undefined, trial_ends_at: undefined })).toBe(false);
  });
});

describe("trialDaysLeft", () => {
  test("null / undefined / past → 0", () => {
    expect(trialDaysLeft(null)).toBe(0);
    expect(trialDaysLeft(undefined)).toBe(0);
    expect(trialDaysLeft(iso(-HOUR))).toBe(0);
    expect(trialDaysLeft(iso(0))).toBe(0);
  });

  test("rounds up partial days (ceil)", () => {
    expect(trialDaysLeft(iso(HOUR))).toBe(1); // <1 day left still shows 1
    expect(trialDaysLeft(iso(DAY))).toBe(1);
    expect(trialDaysLeft(iso(DAY + HOUR))).toBe(2); // 1d1h → ceil → 2
    expect(trialDaysLeft(iso(14 * DAY))).toBe(14);
    expect(trialDaysLeft(iso(14 * DAY - HOUR))).toBe(14);
  });

  test("never negative", () => {
    expect(trialDaysLeft(iso(-100 * DAY))).toBe(0);
  });
});
