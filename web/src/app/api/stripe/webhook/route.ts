import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
// Stripe must see the raw, unparsed body to verify the signature.
export const dynamic = "force-dynamic";

type Status = "trialing" | "active" | "canceled";

function asId(v: string | { id: string } | null | undefined): string | null {
  if (!v) return null;
  return typeof v === "string" ? v : v.id;
}

// active/trialing in Stripe → access; anything else (past_due, unpaid, canceled,
// incomplete, paused, …) → blocked.
function mapSubStatus(s: Stripe.Subscription.Status): Status {
  return s === "active" || s === "trialing" ? "active" : "canceled";
}

async function activateByCheckout(session: Stripe.Checkout.Session) {
  const businessId = session.client_reference_id;
  if (!businessId) {
    console.warn("[stripe] checkout.session.completed without client_reference_id", session.id);
    return;
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("businesses")
    .update({
      subscription_status: "active",
      stripe_customer_id: asId(session.customer),
      stripe_subscription_id: asId(session.subscription),
    })
    .eq("id", businessId);
  if (error) console.error("[stripe] activateByCheckout failed", businessId, error.message);
  else console.log("[stripe] business activated", businessId);
}

async function setStatusBySubscriptionId(subId: string, status: Status) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("businesses")
    .update({ subscription_status: status })
    .eq("stripe_subscription_id", subId)
    .select("id");
  if (error) console.error("[stripe] setStatusBySubscriptionId failed", subId, error.message);
  else if (!data?.length) console.warn("[stripe] no business for subscription", subId);
  else console.log(`[stripe] business ${data[0].id} -> ${status} (sub ${subId})`);
}

async function setStatusByCustomerId(custId: string, status: Status) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("businesses")
    .update({ subscription_status: status })
    .eq("stripe_customer_id", custId)
    .select("id");
  if (error) console.error("[stripe] setStatusByCustomerId failed", custId, error.message);
  else if (!data?.length) console.warn("[stripe] no business for customer", custId);
  else console.log(`[stripe] business ${data[0].id} -> ${status} (cust ${custId})`);
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe] STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const raw = await req.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, sig, secret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "bad signature";
    console.error("[stripe] signature verification failed:", msg);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode === "subscription") await activateByCheckout(session);
        break;
      }
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        await setStatusBySubscriptionId(sub.id, mapSubStatus(sub.status));
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await setStatusBySubscriptionId(sub.id, "canceled");
        break;
      }
      case "invoice.payment_failed": {
        const inv = event.data.object as Stripe.Invoice;
        const cust = asId(inv.customer);
        if (cust) await setStatusByCustomerId(cust, "canceled");
        break;
      }
      case "invoice.paid": {
        const inv = event.data.object as Stripe.Invoice;
        const cust = asId(inv.customer);
        if (cust) await setStatusByCustomerId(cust, "active");
        break;
      }
      default:
        // Acknowledge unhandled events so Stripe doesn't retry.
        break;
    }
  } catch (err) {
    // Log but still 200 — the event was valid; a transient DB error shouldn't
    // trigger endless Stripe retries. (Stripe also retries on 5xx if we prefer.)
    console.error("[stripe] handler error for", event.type, err);
  }

  return NextResponse.json({ received: true });
}
