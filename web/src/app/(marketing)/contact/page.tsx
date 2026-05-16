import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Ready to start closing with visuals? Call us and we'll have your whole team set up the same day.",
  openGraph: {
    title: "Contact VisualBuild — Get Your Team Set Up Today",
    description:
      "Call us and we'll have your team generating AI home previews the same day. No long setup, no contracts.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VisualBuild before and after" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export default function ContactPage() {
  return (
    <main className="flex flex-1 flex-col">

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="px-6 pb-10 pt-16 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
            Get started
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Ready to close with visuals?<br className="hidden sm:block" /> Let&rsquo;s get you set up.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            We set up every account personally. Call us and your whole team will be
            generating visuals the same day — no tickets, no waiting.
          </p>
        </div>
      </section>

      {/* ── PHONE CARD ────────────────────────────────────────────────────── */}
      <section className="px-4 pb-10 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <a
            href={CONTACT.phoneHref}
            className="group flex flex-col items-center gap-4 rounded-2xl border-2 border-brand bg-card p-8 text-center shadow-lg transition hover:opacity-90 lg:p-12"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-brand text-brand-foreground">
              <Phone className="size-6" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Call us directly
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                {CONTACT.phoneDisplay}
              </p>
            </div>
            <span className="text-sm font-medium text-muted-foreground transition group-hover:text-foreground">
              Tap to dial &rarr;
            </span>
          </a>
        </div>
      </section>

      {/* ── HOURS ─────────────────────────────────────────────────────────── */}
      <section className="px-4 pb-10 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Hours</h2>
              <p className="mt-2 text-base font-medium">{CONTACT.hours}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Response time</h2>
              <p className="mt-2 text-base font-medium">{CONTACT.responseTime}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── WHAT HAPPENS NEXT ─────────────────────────────────────────────── */}
      <section className="px-6 pb-16 lg:px-8 lg:pb-24">
        <div className="mx-auto max-w-2xl">
          <h2 className="mb-6 text-lg font-semibold">What happens when you call</h2>
          <ol className="space-y-4">
            {[
              { n: "1", t: "We confirm your team size and categories", b: "Roofing, driveways, doors — let us know what you sell so we configure the right catalog." },
              { n: "2", t: "We create your business account", b: "You'll get login credentials for every employee within minutes. No waiting, no back-and-forth." },
              { n: "3", t: "You upload your first photo", b: "Takes 30 seconds. Most contractors send their first visual to a customer within the hour." },
            ].map(({ n, t, b }) => (
              <li key={n} className="flex gap-4">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground">
                  {n}
                </div>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section className="bg-foreground px-6 py-16 text-background lg:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Not ready to call? See it first.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-background/70">
            Try the interactive demo on the homepage — no signup, no sales call.
            Pick a material and watch it update on a real house.
          </p>
          <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <Link
              href="/#demo"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
            >
              Try the demo
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-background/25 px-6 py-3 text-sm font-semibold text-background transition hover:bg-background/10"
            >
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
