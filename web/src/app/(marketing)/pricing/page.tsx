import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Smartphone,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { ReactNode } from "react";
import AppStoreBadge from "@/components/AppStoreBadge";
import { PLAN, PRICING_FAQ } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "One flat monthly plan — unlimited generations (fair use), your whole team, every category plus custom prompts, address search, AI photo cleanup, and enhance. Start with a 2-week free trial.",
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

          <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:gap-5 sm:p-6 sm:text-left">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Smartphone className="size-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Included with every plan
              </p>
              <p className="mt-1 text-base font-semibold">
                The VisualBuild iOS app is now on the App Store.
              </p>
            </div>
            <AppStoreBadge variant="inline" className="shrink-0" />
          </div>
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

            <span className="mb-4 inline-flex items-center rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
              {PLAN.trialDays}-day free trial · no credit card
            </span>

            <div className="flex items-baseline gap-1.5">
              <span className="text-5xl font-bold tracking-tight">${PLAN.monthly}</span>
              <span className="text-sm text-muted-foreground">/ month + tax</span>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {PLAN.generationsLabel} generations · fair use · whole team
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

      {/* ── FOUNDER SUPPORT CALLOUT ──────────────────────────────────────── */}
      <section className="px-4 pb-12 lg:px-8 lg:pb-16">
        <div className="mx-auto max-w-3xl">
          <div className="relative overflow-hidden rounded-2xl bg-brand p-6 text-brand-foreground shadow-sm sm:p-8">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-foreground/15 ring-1 ring-brand-foreground/25">
                <MessageCircle className="size-6" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-foreground/80">
                  Direct founder support
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                  Got an idea? We&rsquo;ll build it.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-brand-foreground/90 sm:text-base">
                  You have a direct line to the founder — any hour, any day.
                  Need a feature we don&rsquo;t ship yet? A new category? A custom
                  workflow for how your crew quotes? Tell us. If it helps you
                  close more deals, we&rsquo;ll build it. No tickets, no tiers,
                  no upsell.
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-foreground px-4 py-2.5 text-sm font-semibold text-brand transition hover:opacity-90"
              >
                Get in touch
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── WHAT'S ACTUALLY INCLUDED ─────────────────────────────────────── */}
      <section className="px-4 pb-20 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-2xl border border-border bg-card p-6 lg:p-10">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                  What&rsquo;s actually included
                </p>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Not just &ldquo;upload and pick.&rdquo;
                </h2>
              </div>
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                Every account · every category
              </span>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
              <IncludedRow
                icon={<Wand2 className="size-5" aria-hidden />}
                title="Photo cleanup"
              >
                Trees, neighbors, and clutter removed automatically. The cleanup
                pass also runs every time you pull from Street View.
              </IncludedRow>
              <IncludedRow
                icon={<Wand2 className="size-5" aria-hidden />}
                title="Enhance"
              >
                Sharpens blurry, low-res, or grainy phone snaps before generating
                — every surface reads clearly in the after photo.
              </IncludedRow>
              <IncludedRow
                icon={<Sparkles className="size-5" aria-hidden />}
                title="Custom prompt"
              >
                Describe any material in plain English. Useful for niche products
                we don&rsquo;t ship in the catalog.
              </IncludedRow>
              <IncludedRow
                icon={<MapPin className="size-5" aria-hidden />}
                title="Find by address"
              >
                No photo on hand? Type the address. We pull a Street View image
                with autocomplete-backed search.
              </IncludedRow>
              <IncludedRow
                icon={<LayoutGrid className="size-5" aria-hidden />}
                title="Custom categories"
              >
                Add new categories your team needs. They&rsquo;re shared across all
                employees and show up on share pages.
              </IncludedRow>
            </div>
          </div>
        </div>
      </section>

      {/* ── HOW BILLING WORKS ─────────────────────────────────────────────── */}
      <section className="bg-muted/30 px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-3xl font-bold tracking-tight sm:text-4xl">
            Built for the way you actually quote.
          </h2>
          <div className="grid gap-6 sm:grid-cols-3">
            <BillingCard
              title="Flat monthly rate"
              body={`$${PLAN.monthly}/month + tax, no surprises. The price doesn't change based on how many employees you add or which categories you use.`}
            />
            <BillingCard
              title="Unlimited generations"
              body="Generate as much as you need, for your whole team, on one flat price. No counters, no rationing — a fair-use policy in the background only stops abuse."
            />
            <BillingCard
              title={`${PLAN.trialDays}-day free trial`}
              body="Start free, no credit card. We set you up personally so you're generating on real customer photos from day one. Cancel anytime."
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

function IncludedRow({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {children}
        </p>
      </div>
    </div>
  );
}
