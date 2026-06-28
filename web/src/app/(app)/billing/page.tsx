import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, Check, Lock, MessageCircle, Phone } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { CONTACT } from "@/lib/contact";
import { PLAN } from "@/lib/pricing";
import { getBusinessBillingInfo } from "@/lib/db/queries";
import { trialDaysLeft } from "@/lib/billing";

export const metadata = { title: "Billing" };

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default async function BillingPage() {
  const user = await requireUser();

  // Admins have no business; the tab is hidden for them, but guard direct visits.
  if (!user.businessId) redirect("/dashboard");

  // State comes from the session (same source as the nav banner) so a failed
  // billing-info read can never flip a real subscription to a false "expired".
  const state = user.accessState;
  const trialEndsAt = user.trialEndsAt;
  const isOwner = user.role === "owner";
  const daysLeft = trialDaysLeft(trialEndsAt);

  // Extra display-only details (member-since, plan label); null-safe.
  const biz = await getBusinessBillingInfo(user.businessId);

  // Stripe Payment Link (set STRIPE_PAYMENT_LINK in env). client_reference_id
  // lets a future webhook match the payment back to this business.
  const paymentLink = process.env.STRIPE_PAYMENT_LINK;
  let subscribeUrl: string | null = null;
  if (paymentLink) {
    const url = new URL(paymentLink);
    url.searchParams.set("client_reference_id", user.businessId);
    subscribeUrl = url.toString();
  }

  const smsBody = encodeURIComponent(
    `Hi, I'd like to set up billing for my VisualBuild account (${user.businessName}).`,
  );

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 sm:px-4 sm:py-6 lg:px-6 lg:py-8">

        {/* ── Status ─────────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Subscription
          </p>

          {state === "active" && (
            <>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">Active</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                You&apos;re on the {PLAN.name} plan — ${PLAN.monthly}/month. Thanks for
                being with us.
              </p>
              {isOwner && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Need to update your card or cancel? Just reach out — we&apos;ll take care
                  of it.
                </p>
              )}
            </>
          )}

          {state === "trialing" && (
            <>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">
                Free trial — {daysLeft} {daysLeft === 1 ? "day" : "days"} left
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your trial ends {formatDate(trialEndsAt)}. Generate as much as you
                want until then — no charge.
              </p>
              {isOwner ? (
                <div className="mt-4">
                  <SubscribeButton subscribeUrl={subscribeUrl} label="Set up billing now" />
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Your account owner can set up billing from here.
                </p>
              )}
            </>
          )}

          {(state === "expired" || state === "canceled") && (
            <>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">
                {state === "canceled" ? "Subscription canceled" : "Your free trial has ended"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Upgrade to the {PLAN.name} plan — ${PLAN.monthly}/month, unlimited
                generations (fair use) — to keep generating.
              </p>
              {isOwner ? (
                <div className="mt-4">
                  <SubscribeButton
                    subscribeUrl={subscribeUrl}
                    label={`Upgrade — $${PLAN.monthly}/month`}
                  />
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-sm font-medium">
                  Ask your account owner to set up billing to restore access.
                </p>
              )}
            </>
          )}
        </section>

        {/* ── Plan ───────────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Plan
              </p>
              <h2 className="mt-0.5 text-lg font-semibold">{PLAN.name}</h2>
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold tracking-tight">${PLAN.monthly}</span>
              <span className="text-sm text-muted-foreground"> / mo</span>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {PLAN.features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Member since {formatDate(biz?.createdAt)}.
          </p>
        </section>

        {/* ── Contact / manage ───────────────────────────────────────── */}
        {isOwner && (
          <section className="rounded-2xl border border-brand/30 bg-brand/5 p-4 sm:p-5 lg:p-6">
            <div className="flex items-center gap-2.5">
              <MessageCircle className="size-5 shrink-0 text-brand" aria-hidden />
              <h3 className="font-semibold">Questions about billing?</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Start, update your card, or cancel any time — we handle it personally.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <a
                href={`sms:${CONTACT.phoneHref.replace("tel:", "")}?body=${smsBody}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground hover:opacity-90 sm:py-2.5"
              >
                <MessageCircle className="size-4" aria-hidden />
                Text us
              </a>
              <a
                href={CONTACT.phoneHref}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted sm:py-2.5"
              >
                <Phone className="size-4" aria-hidden />
                {CONTACT.phoneDisplay}
              </a>
            </div>
            <p className="mt-2.5 text-xs text-muted-foreground">
              {CONTACT.hours} · {CONTACT.responseTime}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

// Renders the Stripe Payment Link button, or a contact fallback if the link
// isn't configured yet.
function SubscribeButton({
  subscribeUrl,
  label,
}: {
  subscribeUrl: string | null;
  label: string;
}) {
  if (!subscribeUrl) {
    return (
      <a
        href={CONTACT.phoneHref}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90 sm:w-auto"
      >
        <Phone className="size-4" aria-hidden />
        Call to set up billing — {CONTACT.phoneDisplay}
      </a>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <a
        href={subscribeUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ backgroundColor: "#635BFF" }}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto"
      >
        <Image
          src="/stripeLogo.png"
          alt="Stripe"
          width={960}
          height={400}
          className="h-4 w-auto brightness-0 invert"
        />
        <span className="h-4 w-px bg-white/30" aria-hidden />
        {label}
        <ArrowRight className="size-4" aria-hidden />
      </a>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3" aria-hidden />
        Secure checkout — powered by Stripe
      </p>
    </div>
  );
}
