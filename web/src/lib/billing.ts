// Source of truth for trial / subscription access. Shared by the generate
// routes (server-side enforcement), the Billing page, and the app banner.

export type SubscriptionStatus = "trialing" | "active" | "canceled";

export type BillingFields = {
  subscription_status: string | null | undefined;
  trial_ends_at: string | null | undefined;
};

export type AccessState = "active" | "trialing" | "expired" | "canceled";

/** Derive the effective access state, collapsing an elapsed trial to "expired". */
export function accessState(biz: BillingFields): AccessState {
  const status = (biz.subscription_status ?? "trialing") as SubscriptionStatus;
  if (status === "active") return "active";
  if (status === "canceled") return "canceled";
  // trialing
  if (biz.trial_ends_at && Date.now() < new Date(biz.trial_ends_at).getTime()) {
    return "trialing";
  }
  return "expired";
}

/** Whether the business may currently generate. */
export function hasActiveAccess(biz: BillingFields): boolean {
  const state = accessState(biz);
  return state === "active" || state === "trialing";
}

/** Whole days remaining in the trial (0 if past / missing). For display only. */
export function trialDaysLeft(trialEndsAt: string | null | undefined): number {
  if (!trialEndsAt) return 0;
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}
