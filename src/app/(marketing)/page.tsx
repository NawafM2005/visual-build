"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ImageUp, Link2, Sparkles, X, ZoomIn } from "lucide-react";
import Configurator from "@/components/Configurator";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { PLAN } from "@/lib/pricing";

export default function HomePage() {
  const [demoCategory, setDemoCategory] = useState<CategoryId>("driveway");
  const [demoOption, setDemoOption] = useState<string | null>("asphalt");
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);

  const demoUrl = demoOption ? `/demo/${demoCategory}-${demoOption}.jpg` : null;

  return (
    <main className="flex flex-1 flex-col">

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="px-6 pb-12 pt-16 sm:pt-24 lg:px-8 lg:pb-20 lg:pt-32">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
            For contractors &amp; remodelers
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Sell with a picture,<br className="hidden sm:block" /> not a pitch.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Attach a photorealistic before/after of the customer&rsquo;s actual house to every quote.
            Upload a photo, pick a material, share the visual — in under 30 seconds.
          </p>
          <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <Link
              href="/try"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-7 py-3.5 text-base font-semibold text-brand-foreground transition hover:opacity-90"
            >
              Try it free
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <Link
              href="/contact"
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-7 py-3.5 text-base font-semibold transition hover:bg-muted"
            >
              Get set up today
            </Link>
          </div>
        </div>
      </section>

      {/* ── PROOF STRIP ───────────────────────────────────────────────────── */}
      <div className="border-y border-border bg-muted/30 py-5">
        <div className="mx-auto max-w-4xl px-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Works for:</span>
            {["Roofing", "Driveways", "Front Doors", "Garage Doors", "Windows"].map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-brand" />
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── VALUE PROPS ───────────────────────────────────────────────────── */}
      <section className="px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Customers say yes faster<br className="hidden sm:block" /> when they can see it.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
              Stop asking customers to imagine the finished job from a catalog swatch.
              Show them their house, transformed — before you leave the driveway.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            <ValueCard
              icon={<Sparkles className="size-6" aria-hidden />}
              title="Close on the spot"
            >
              Show the visual during the estimate. When they can see exactly what they&rsquo;re getting,
              the decision happens in the room — not weeks later after three follow-up calls.
            </ValueCard>
            <ValueCard
              icon={<ImageUp className="size-6" aria-hidden />}
              title="Stand out from every other quote"
            >
              You&rsquo;re the only contractor who showed them a picture of their actual house.
              Everyone else sent a PDF with material names and a price. You sent proof.
            </ValueCard>
            <ValueCard
              icon={<Link2 className="size-6" aria-hidden />}
              title="Send it with the quote"
            >
              Share a before/after link customers can forward to their spouse, their kids, their HOA.
              Your visual keeps selling after you drive away.
            </ValueCard>
          </div>
        </div>
      </section>

      {/* ── DEMO ──────────────────────────────────────────────────────────── */}
      <section id="demo" className="bg-muted/30 px-4 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Try it right now.
            </h2>
            <p className="mt-3 text-base text-muted-foreground sm:text-lg">
              Pick any material below and see the house update instantly.
            </p>
          </div>

          {/* Before / After images side by side */}
          <div className="grid grid-cols-2 gap-3">
            <div className="relative overflow-hidden rounded-2xl border border-border shadow-md">
              <button
                type="button"
                onClick={() => setOverlay({ url: "/demo/original.jpg", label: "Before" })}
                className="group block w-full"
                aria-label="Enlarge before image"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/demo/original.jpg"
                  alt="Before"
                  className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90 sm:aspect-video"
                />
              </button>
              <div className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                Before
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-border shadow-md">
              <button
                type="button"
                onClick={demoUrl ? () => setOverlay({ url: demoUrl, label: "After" }) : undefined}
                className="group block w-full"
                aria-label="Enlarge after image"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={demoUrl ?? "/demo/original.jpg"}
                  alt="After"
                  className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90 sm:aspect-video"
                />
              </button>
              <div className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                After
              </div>
            </div>
          </div>

          {/* Options below the images */}
          <div className="mt-4 rounded-2xl border border-border bg-card px-4 py-5 shadow-lg lg:px-6 lg:py-6">
            <Configurator
              selectedCategory={demoCategory}
              onCategoryChange={(id) => {
                setDemoCategory(id);
                const first = CATEGORIES.find((c) => c.id === id)?.options[0]?.id ?? null;
                setDemoOption(first);
              }}
              selectedOption={demoOption}
              onOptionChange={setDemoOption}
              categoryIds={["roof", "driveway"]}
              layout="grid"
            />
          </div>

          <p className="mt-3 text-center text-xs text-muted-foreground">
            Demo uses pre-generated images.{" "}
            <Link
              href="/try"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Try it free with your own photo →
            </Link>
          </p>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section className="px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              From estimate to visual in three steps.
            </h2>
            <p className="mt-3 text-base text-muted-foreground sm:text-lg">
              No editing software. No design fees. No waiting.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            <Step icon={<ImageUp className="size-7" aria-hidden />} step="01" title="Snap a photo">
              Take a photo of the customer&rsquo;s house on-site — phone camera is all you need.
            </Step>
            <Step icon={<ZoomIn className="size-7" aria-hidden />} step="02" title="Pick the material">
              Choose a material from the catalog. Built-in options plus your own custom library.
            </Step>
            <Step icon={<Link2 className="size-7" aria-hidden />} step="03" title="Share the visual">
              Get a shareable link instantly. Drop it in the quote, text it to the customer,
              or pull it up on your phone right there at the door.
            </Step>
          </div>
        </div>
      </section>

      {/* ── BEFORE / AFTER COPY BREAK ─────────────────────────────────────── */}
      <section className="bg-foreground px-6 py-16 text-background lg:px-8 lg:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="grid gap-8 sm:grid-cols-2 sm:gap-12">
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-background/50">
                Before VisualBuild
              </p>
              <ul className="space-y-3 text-sm text-background/70">
                {[
                  "Email a quote with material names and prices",
                  'Customer says "let me think about it"',
                  "Three follow-up calls over two weeks",
                  "They go with the competitor who showed them something",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="mt-1 shrink-0 text-background/40">—</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                After VisualBuild
              </p>
              <ul className="space-y-3 text-sm text-background/90">
                {[
                  "Quote includes a before/after of their actual house",
                  "Customer shows their spouse while you're still there",
                  "They sign the same day",
                  "You move to the next job",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="mt-1 shrink-0 text-brand">✓</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── PRICING TEASER ────────────────────────────────────────────────── */}
      <section className="px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-4xl">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                One tool that pays for itself<br className="hidden sm:block" /> the first deal it closes.
              </h2>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                ${PLAN.monthly}/month for your entire team — every category, every employee,
                {" "}{PLAN.generations} generations a month. No tiers.
              </p>
              <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row">
                <Link
                  href="/pricing"
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
                >
                  See what&rsquo;s included
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-5 py-3 text-sm font-semibold transition hover:bg-muted"
                >
                  Get set up today
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border-2 border-brand bg-card p-6 shadow-lg lg:p-8">
              <h3 className="text-xl font-semibold">{PLAN.name}</h3>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-bold tracking-tight">${PLAN.monthly}</span>
                <span className="text-sm text-muted-foreground">/ month</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {PLAN.generations} generations · all categories · whole team
              </p>
              <ul className="mt-5 space-y-2">
                {PLAN.features.slice(0, 4).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="mt-0.5 shrink-0 text-brand">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/contact"
                className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
              >
                Get set up
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ────────────────────────────────────────────────────── */}
      <section className="bg-foreground px-6 py-20 text-background lg:py-28">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Send your first visual<br className="hidden sm:block" /> with your next quote.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-background/70 sm:text-lg">
            We&apos;ll have your whole team set up the same day you reach out.
          </p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <Link
              href="/try"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-8 py-4 text-base font-semibold text-brand-foreground transition hover:opacity-90 sm:text-lg"
            >
              Try it free
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <Link
              href="/contact"
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-background/25 px-8 py-4 text-base font-semibold text-background transition hover:bg-background/10 sm:text-lg"
            >
              Get set up
            </Link>
          </div>
        </div>
      </section>

      {/* ── FULLSCREEN OVERLAY ────────────────────────────────────────────── */}
      {overlay && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">{overlay.label}</p>
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOverlay(null)}
            className="min-h-0 w-full flex-1 cursor-zoom-out p-4"
            aria-label="Close fullscreen"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={overlay.url} alt={overlay.label} className="h-full w-full object-contain" />
          </button>
        </div>
      )}
    </main>
  );
}

function ValueCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
        {icon}
      </div>
      <h3 className="mb-2 text-base font-semibold">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

function Step({ icon, step, title, children }: { icon: ReactNode; step: string; title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-muted">
        {icon}
      </div>
      <div className="mb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
        Step {step}
      </div>
      <h3 className="mb-2 text-lg font-semibold">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}
