import Stripe from "stripe";

// Server-only Stripe client. Never import into client components.
// apiVersion is intentionally omitted so the installed SDK uses its pinned
// default and the account's configured version.
let cached: Stripe | null = null;

export function getStripe(): Stripe {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  cached = new Stripe(key);
  return cached;
}
