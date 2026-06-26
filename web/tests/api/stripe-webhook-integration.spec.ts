// End-to-end webhook integration: sign REAL Stripe events with the webhook
// secret, POST them to the running server, and assert the business row in the
// real DB changes accordingly. This exercises the full path
// (signature verify → handler → service-role DB write) without a card.
//
// Requires: dev server running, E2E user A + service-role key, STRIPE_SECRET_KEY
// + STRIPE_WEBHOOK_SECRET (must match the server's), and migrations 000002/000003
// applied (incl. stripe_customer_id / stripe_subscription_id).

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import Stripe from "stripe";
import { E2E, userAReady } from "../helpers/env";
import { createAdminClient } from "../helpers/supa";

const SECRET = process.env.STRIPE_SECRET_KEY;
const WHSEC = process.env.STRIPE_WEBHOOK_SECRET;
const READY =
  userAReady() &&
  !!E2E.userA.businessId &&
  !!process.env.SUPABASE_SERVICE_ROLE_KEY &&
  !!SECRET &&
  !!WHSEC;

const stripe = SECRET ? new Stripe(SECRET) : null;
const admin = READY ? createAdminClient() : null;
const bizId = E2E.userA.businessId;
const CUSTOMER = "cus_itest_" + Date.now();
const SUBSCRIPTION = "sub_itest_" + Date.now();

type Row = {
  subscription_status: string;
  trial_ends_at: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
};
let original: Row | null = null;

function postSigned(event: unknown, secret = WHSEC!): Promise<Response> {
  const payload = JSON.stringify(event);
  const header = stripe!.webhooks.generateTestHeaderString({ payload, secret });
  return fetch(`${E2E.baseUrl}/api/stripe/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": header },
    body: payload,
  });
}

async function row(): Promise<Row> {
  const { data } = await admin!
    .from("businesses")
    .select("subscription_status, trial_ends_at, stripe_customer_id, stripe_subscription_id")
    .eq("id", bizId)
    .single();
  return data as Row;
}

async function seedExpiredWithSub() {
  await admin!
    .from("businesses")
    .update({
      subscription_status: "trialing",
      trial_ends_at: new Date(Date.now() - 86_400_000).toISOString(),
      stripe_customer_id: CUSTOMER,
      stripe_subscription_id: SUBSCRIPTION,
    })
    .eq("id", bizId);
}

beforeAll(async () => {
  if (!READY) return;
  original = await row();
});

afterAll(async () => {
  if (admin && original) {
    await admin
      .from("businesses")
      .update({
        subscription_status: original.subscription_status,
        trial_ends_at: original.trial_ends_at,
        stripe_customer_id: original.stripe_customer_id,
        stripe_subscription_id: original.stripe_subscription_id,
      })
      .eq("id", bizId);
  }
});

describe("Stripe webhook — signed end-to-end against real DB", () => {
  test.skipIf(!READY)("checkout.session.completed → business Active + stripe ids stored", async () => {
    // Start from an expired trial to prove the event flips access on.
    await admin!
      .from("businesses")
      .update({ subscription_status: "trialing", trial_ends_at: new Date(Date.now() - 86_400_000).toISOString(), stripe_customer_id: null, stripe_subscription_id: null })
      .eq("id", bizId);

    const res = await postSigned({
      id: "evt_test_1",
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", client_reference_id: bizId, customer: CUSTOMER, subscription: SUBSCRIPTION } },
    });
    expect(res.status).toBe(200);

    const r = await row();
    expect(r.subscription_status).toBe("active");
    expect(r.stripe_customer_id).toBe(CUSTOMER);
    expect(r.stripe_subscription_id).toBe(SUBSCRIPTION);
  });

  test.skipIf(!READY)("customer.subscription.deleted (by sub id) → Canceled", async () => {
    await seedExpiredWithSub();
    await admin!.from("businesses").update({ subscription_status: "active" }).eq("id", bizId);

    const res = await postSigned({
      id: "evt_test_2",
      type: "customer.subscription.deleted",
      data: { object: { id: SUBSCRIPTION, status: "canceled" } },
    });
    expect(res.status).toBe(200);
    expect((await row()).subscription_status).toBe("canceled");
  });

  test.skipIf(!READY)("invoice.payment_failed (by customer id) → Canceled", async () => {
    await seedExpiredWithSub();
    await admin!.from("businesses").update({ subscription_status: "active" }).eq("id", bizId);

    const res = await postSigned({
      id: "evt_test_3",
      type: "invoice.payment_failed",
      data: { object: { customer: CUSTOMER } },
    });
    expect(res.status).toBe(200);
    expect((await row()).subscription_status).toBe("canceled");
  });

  test.skipIf(!READY)("invoice.paid (by customer id) → Active (renewal recovery)", async () => {
    await seedExpiredWithSub();
    await admin!.from("businesses").update({ subscription_status: "canceled" }).eq("id", bizId);

    const res = await postSigned({
      id: "evt_test_4",
      type: "invoice.paid",
      data: { object: { customer: CUSTOMER } },
    });
    expect(res.status).toBe(200);
    expect((await row()).subscription_status).toBe("active");
  });

  test.skipIf(!READY)("forged signature (wrong secret) → 400 and DB unchanged", async () => {
    await seedExpiredWithSub();
    await admin!.from("businesses").update({ subscription_status: "active" }).eq("id", bizId);

    const res = await postSigned(
      { id: "evt_test_5", type: "customer.subscription.deleted", data: { object: { id: SUBSCRIPTION, status: "canceled" } } },
      "whsec_totally_wrong_secret",
    );
    expect(res.status).toBe(400);
    expect((await row()).subscription_status).toBe("active"); // not flipped
  });

  test.skipIf(!READY)("unmatched client_reference_id → 200, no business changed", async () => {
    await seedExpiredWithSub(); // business is 'trialing' + expired
    const res = await postSigned({
      id: "evt_test_6",
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", client_reference_id: "00000000-0000-0000-0000-000000000000", customer: "cus_x", subscription: "sub_x" } },
    });
    expect(res.status).toBe(200);
    // Our business (different id) is untouched — still trialing/expired.
    expect((await row()).subscription_status).toBe("trialing");
  });
});
