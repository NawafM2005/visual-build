import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PLAN, PRICING_FAQ } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "One flat monthly plan — your whole team, all 5 categories, unlimited shareable visuals. Get set up today.",
  openGraph: {
    title: "VisualBuild Pricing — Simple Flat-Rate for Contractors",
    description:
      "One flat monthly plan for your whole team. All categories, unlimited shareable before/after visuals.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VisualBuild before and after" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export default function PricingPage() {
  return (
    <main className="flex flex-1 flex-col">

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="px-6 pb-10 pt-16 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
            Pricing
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            One tool that pays for itself<br className="hidden sm:block" /> the first deal it closes.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Flat monthly rate. Your whole team. Every category. No tiers to figure out,
            no add-ons to track — just visuals that close deals.
          </p>
        </div>
      </section>

      {/* ── PLAN CARD ─────────────────────────────────────────────────────── */}
      <section className="px-4 pb-20 lg:px-8">
        <div className="mx-auto max-w-lg">
          <div className="relative rounded-2xl border-2 border-brand bg-card p-8 shadow-lg lg:p-10">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">{PLAN.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  For roofing, renovation, and remodeling contractors
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground">
                All categories
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-5xl font-bold tracking-tight">${PLAN.monthly}</span>
              <span className="text-sm text-muted-foreground">/ month</span>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {PLAN.generations} generations per month · resets the 1st
            </p>

            <ul className="mt-8 space-y-3">
              {PLAN.features.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href="/contact"
              className="mt-8 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
            >
              {PLAN.ctaLabel}
              <ArrowRight className="size-4" aria-hidden />
            </Link>

            <p className="mt-4 text-center text-xs text-muted-foreground">
              No self-serve sign-up — we set you up personally, same day.
            </p>
          </div>
        </div>
      </section>

      {/* ── HOW BILLING WORKS ─────────────────────────────────────────────── */}
      <section className="bg-muted/30 px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-3xl font-bold tracking-tight sm:text-4xl">
            Simple by design.
          </h2>
          <div className="grid gap-6 sm:grid-cols-3">
            <BillingCard
              title="Flat monthly rate"
              body={`$${PLAN.monthly} every month, no surprises. The price doesn't change based on how many employees you add or which categories you use.`}
            />
            <BillingCard
              title="Shared generation pool"
              body={`Your team shares ${PLAN.generations} generations per month. They roll up to the business — so if two employees each run 50, you've used your full allocation.`}
            />
            <BillingCard
              title="Resets on the 1st"
              body="Your counter resets at midnight on the first of every calendar month — not 30 days from signup. Easy to track, easy to plan."
            />
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────────── */}
      <section className="px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Questions, answered.</h2>
          </div>
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {PRICING_FAQ.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex cursor-pointer touch-manipulation items-center justify-between gap-4 px-5 py-5 text-left text-sm font-semibold transition hover:bg-muted/50 lg:px-6">
                  <span>{item.q}</span>
                  <span aria-hidden className="text-lg text-muted-foreground transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="px-5 pb-5 text-sm text-muted-foreground lg:px-6">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section className="bg-foreground px-6 py-20 text-background lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Send your first visual with your next quote.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-background/70 sm:text-lg">
            Reach out and we&apos;ll have your team set up the same day.
          </p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <Link
              href="/contact"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition hover:opacity-90"
            >
              Get set up today
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <Link
              href="/#demo"
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-background/25 px-6 py-3 text-base font-semibold text-background transition hover:bg-background/10"
            >
              See the demo first
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function BillingCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <h3 className="mb-2 font-semibold">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
