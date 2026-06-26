// White-box tests for the Stripe webhook handler.
// We mock signature verification (@/lib/stripe) and the service-role DB client
// (@/lib/supabase/admin), then drive POST() directly with crafted events and
// assert the exact DB mutation each event produces. No server, no network.

import { describe, test, expect, beforeEach, vi } from "vitest";

const { constructEvent, db, makeBuilder } = vi.hoisted(() => {
  const constructEvent = vi.fn();
  type Call = { values: Record<string, unknown>; col: string; val: string };
  const db = {
    calls: [] as Call[],
    result: { data: [{ id: "biz-1" }] as { id: string }[] | null, error: null as { message: string } | null },
    reset() {
      this.calls = [];
      this.result = { data: [{ id: "biz-1" }], error: null };
    },
  };
  const makeBuilder = () => {
    let values: Record<string, unknown> = {};
    return {
      from() {
        return this;
      },
      update(v: Record<string, unknown>) {
        values = v;
        return this;
      },
      eq(col: string, val: string) {
        const record = () => db.calls.push({ values, col, val });
        // Awaitable directly (no .select) AND chainable via .select("id").
        return {
          select() {
            record();
            return Promise.resolve(db.result);
          },
          then(onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) {
            record();
            return Promise.resolve(db.result).then(onF, onR);
          },
        };
      },
    };
  };
  return { constructEvent, db, makeBuilder };
});

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => makeBuilder(),
}));

import { POST } from "@/app/api/stripe/webhook/route";

function req(body = "{}", headers: Record<string, string> = { "stripe-signature": "sig" }) {
  return new Request("http://localhost/api/stripe/webhook", { method: "POST", headers, body });
}

// Crafts a verified event and fires it through the handler.
async function fire(event: unknown) {
  constructEvent.mockReturnValueOnce(event);
  return POST(req());
}

beforeEach(() => {
  db.reset();
  constructEvent.mockReset();
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
});

describe("guards", () => {
  test("missing STRIPE_WEBHOOK_SECRET → 500, no DB writes", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const res = await POST(req());
    expect(res.status).toBe(500);
    expect(db.calls).toHaveLength(0);
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  });

  test("missing stripe-signature header → 400", async () => {
    const res = await POST(req("{}", {}));
    expect(res.status).toBe(400);
    expect(constructEvent).not.toHaveBeenCalled();
  });

  test("bad signature (constructEvent throws) → 400, no DB writes", async () => {
    constructEvent.mockImplementationOnce(() => {
      throw new Error("No signatures found matching the expected signature");
    });
    const res = await POST(req());
    expect(res.status).toBe(400);
    expect(db.calls).toHaveLength(0);
  });
});

describe("checkout.session.completed", () => {
  test("subscription mode → activates business + stores stripe ids", async () => {
    const res = await fire({
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", client_reference_id: "biz-1", customer: "cus_1", subscription: "sub_1" } },
    });
    expect(res.status).toBe(200);
    expect(db.calls).toEqual([
      {
        values: { subscription_status: "active", stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1" },
        col: "id",
        val: "biz-1",
      },
    ]);
  });

  test("customer/subscription as expanded objects → ids extracted", async () => {
    await fire({
      type: "checkout.session.completed",
      data: {
        object: {
          mode: "subscription",
          client_reference_id: "biz-9",
          customer: { id: "cus_obj" },
          subscription: { id: "sub_obj" },
        },
      },
    });
    expect(db.calls[0].values).toMatchObject({ stripe_customer_id: "cus_obj", stripe_subscription_id: "sub_obj" });
    expect(db.calls[0].val).toBe("biz-9");
  });

  test("missing client_reference_id → no DB write, still 200", async () => {
    const res = await fire({
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", client_reference_id: null, customer: "cus_1", subscription: "sub_1" } },
    });
    expect(res.status).toBe(200);
    expect(db.calls).toHaveLength(0);
  });

  test("mode 'payment' (not subscription) → ignored", async () => {
    const res = await fire({
      type: "checkout.session.completed",
      data: { object: { mode: "payment", client_reference_id: "biz-1" } },
    });
    expect(res.status).toBe(200);
    expect(db.calls).toHaveLength(0);
  });
});

describe("customer.subscription.* status mapping", () => {
  const cases: Array<[string, "active" | "canceled"]> = [
    ["active", "active"],
    ["trialing", "active"],
    ["past_due", "canceled"],
    ["unpaid", "canceled"],
    ["canceled", "canceled"],
    ["incomplete_expired", "canceled"],
    ["paused", "canceled"],
  ];
  for (const [stripeStatus, expected] of cases) {
    test(`updated → ${stripeStatus} maps to ${expected} (by subscription id)`, async () => {
      await fire({
        type: "customer.subscription.updated",
        data: { object: { id: "sub_1", status: stripeStatus, customer: "cus_1" } },
      });
      expect(db.calls).toEqual([
        { values: { subscription_status: expected }, col: "stripe_subscription_id", val: "sub_1" },
      ]);
    });
  }

  test("deleted → canceled (by subscription id)", async () => {
    await fire({ type: "customer.subscription.deleted", data: { object: { id: "sub_x", status: "canceled" } } });
    expect(db.calls).toEqual([
      { values: { subscription_status: "canceled" }, col: "stripe_subscription_id", val: "sub_x" },
    ]);
  });
});

describe("invoice.* events (mapped by customer id)", () => {
  test("payment_failed → canceled (block immediately)", async () => {
    await fire({ type: "invoice.payment_failed", data: { object: { customer: "cus_7" } } });
    expect(db.calls).toEqual([
      { values: { subscription_status: "canceled" }, col: "stripe_customer_id", val: "cus_7" },
    ]);
  });

  test("paid → active (renewal/recovery)", async () => {
    await fire({ type: "invoice.paid", data: { object: { customer: "cus_7" } } });
    expect(db.calls).toEqual([
      { values: { subscription_status: "active" }, col: "stripe_customer_id", val: "cus_7" },
    ]);
  });

  test("invoice with no customer → no DB write, 200", async () => {
    const res = await fire({ type: "invoice.paid", data: { object: { customer: null } } });
    expect(res.status).toBe(200);
    expect(db.calls).toHaveLength(0);
  });
});

describe("robustness", () => {
  test("unknown event type → 200 no-op", async () => {
    const res = await fire({ type: "charge.refunded", data: { object: {} } });
    expect(res.status).toBe(200);
    expect(db.calls).toHaveLength(0);
  });

  test("DB error during handling → still 200 (logged, no Stripe retry storm)", async () => {
    db.result = { data: null, error: { message: "db down" } };
    const res = await fire({
      type: "customer.subscription.deleted",
      data: { object: { id: "sub_1", status: "canceled" } },
    });
    expect(res.status).toBe(200);
    expect(db.calls).toHaveLength(1); // attempted the write
  });

  test("idempotent: same event delivered twice produces the same write twice, both 200", async () => {
    const event = {
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", client_reference_id: "biz-1", customer: "cus_1", subscription: "sub_1" } },
    };
    const r1 = await fire(event);
    const r2 = await fire(event);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(db.calls).toHaveLength(2);
    expect(db.calls[0]).toEqual(db.calls[1]);
  });
});
