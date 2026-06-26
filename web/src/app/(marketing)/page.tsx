"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CornerDownLeft,
  ImageUp,
  Link2,
  MapPin,
  Plus,
  Sparkles,
  Wand2,
  X,
  ZoomIn,
} from "lucide-react";
import Configurator from "@/components/Configurator";
import { CATEGORIES, DEFAULT_VISIBLE_CATEGORIES, type CategoryId } from "@/lib/categories";
import { PLAN } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type DemoScene = "exterior" | "interior";

const DEMO_SCENES: Record<
  DemoScene,
  {
    sourceUrl: string;
    categoryIds: CategoryId[];
    defaultCategory: CategoryId;
    defaultOption: string;
  }
> = {
  exterior: {
    sourceUrl: "/demo/original.jpg",
    categoryIds: ["roof", "driveway"],
    defaultCategory: "driveway",
    defaultOption: "smooth-asphalt",
  },
  interior: {
    sourceUrl: "/demo/interior-original.jpg",
    categoryIds: ["kitchen-cabinets", "flooring"],
    defaultCategory: "kitchen-cabinets",
    defaultOption: "two-tone-navy-white",
  },
};

// Default-visible categories grouped for the "Custom Categories" showcase.
// Hardcoded because the marketing copy splits "outdoor backyard" out of the
// data model's `scope.kind === "exterior"` bucket and we want the breadth
// to read clearly to non-technical visitors.
const BUILTIN_GROUPS: { label: string; ids: CategoryId[] }[] = [
  {
    label: "Exterior",
    ids: ["roof", "driveway", "front-door", "garage-door", "windows", "siding", "exterior-paint"],
  },
  { label: "Outdoor", ids: ["patio"] },
  { label: "Interior", ids: ["flooring", "kitchen-cabinets"] },
];

function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export default function HomePage() {
  const [demoScene, setDemoScene] = useState<DemoScene>("exterior");
  const [demoCategory, setDemoCategory] = useState<CategoryId>(
    DEMO_SCENES.exterior.defaultCategory,
  );
  const [demoOption, setDemoOption] = useState<string | null>(
    DEMO_SCENES.exterior.defaultOption,
  );
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);

  const scene = DEMO_SCENES[demoScene];
  const demoUrl = demoOption ? `/demo/${demoCategory}-${demoOption}.jpg` : null;

  function switchScene(next: DemoScene) {
    if (next === demoScene) return;
    setDemoScene(next);
    setDemoCategory(DEMO_SCENES[next].defaultCategory);
    setDemoOption(DEMO_SCENES[next].defaultOption);
  }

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
            Attach a photorealistic before/after of the customer&rsquo;s actual project — inside or out — to every quote.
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
            {[
              "Roofing",
              "Driveways",
              "Siding",
              "Patios",
              "Kitchens",
              "Flooring",
              "Interior Walls",
            ].map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-brand" />
                {t}
              </span>
            ))}
            <span className="italic text-muted-foreground/80">
              + anything else you sell
            </span>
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
              Toggle between outdoor and indoor — pick any material and the project updates instantly.
            </p>
          </div>

          {/* Scene toggle */}
          <div className="mb-6 flex justify-center">
            <div
              role="tablist"
              aria-label="Choose demo scene"
              className="inline-flex rounded-full border border-border bg-card p-0.5 text-sm shadow-sm"
            >
              {(["exterior", "interior"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="tab"
                  aria-selected={demoScene === s}
                  onClick={() => switchScene(s)}
                  className={cn(
                    "inline-flex min-w-[7.5rem] items-center justify-center rounded-full px-4 py-1.5 font-medium transition",
                    demoScene === s
                      ? "bg-foreground text-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s === "exterior" ? "Outdoor" : "Indoor"}
                </button>
              ))}
            </div>
          </div>

          {/* Before / After images side by side */}
          <div className="grid grid-cols-2 gap-3">
            <div className="relative overflow-hidden rounded-2xl border border-border shadow-md">
              <button
                type="button"
                onClick={() => setOverlay({ url: scene.sourceUrl, label: "Before" })}
                className="group block w-full"
                aria-label="Enlarge before image"
              >
                <Image
                  src={scene.sourceUrl}
                  alt="Before"
                  width={1200}
                  height={900}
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
                <Image
                  src={demoUrl ?? scene.sourceUrl}
                  alt="After"
                  width={1200}
                  height={900}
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
              categoryIds={scene.categoryIds}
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

      {/* ── BEYOND THE BASICS ─────────────────────────────────────────────── */}
      <section className="bg-muted/20 px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-14 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
              Beyond the basics
            </p>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Built for messy real-world quotes.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Customers don&rsquo;t always send a clean photo, or want a material we ship
              by default. The tool handles both.
            </p>
          </div>

          {/* ── Feature A — AI Photo Cleanup ─────────────────────────────── */}
          <div className="mb-20 grid items-center gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
            <div className="relative rounded-3xl bg-muted/40 p-6 sm:p-8">
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-border bg-card shadow-md sm:aspect-[4/5] sm:-rotate-1">
                  <Image
                    src="/cleanup/beforeCleanup.png"
                    alt="House photo before cleanup — trees and clutter in frame"
                    fill
                    sizes="(max-width: 1024px) 50vw, 30vw"
                    className="object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow">
                    Before
                  </span>
                </div>
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-border bg-card shadow-md sm:aspect-[4/5] sm:rotate-1">
                  <Image
                    src="/cleanup/afterCleanup.png"
                    alt="House photo after cleanup — centered and clean"
                    fill
                    sizes="(max-width: 1024px) 50vw, 30vw"
                    className="object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground shadow">
                    After
                  </span>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Photo cleanup
              </p>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Bad photo? Not your problem.
              </h3>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                Trees, telephone wires, the neighbor&rsquo;s house in the frame — cleanup
                runs in one click. The AI removes the clutter, centers the customer&rsquo;s
                home, and upscales the result. The picture you generate from is
                always clean.
              </p>
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-border">
                <Wand2 className="size-3.5 text-brand" aria-hidden />
                One click · Before → After
              </p>
            </div>
          </div>

          {/* ── Feature A.5 — Enhance ────────────────────────────────────── */}
          {/* Mobile (< lg): original side-by-side layout — copy + small image card.
              Desktop (lg+): copy centered on top, big image pair full width below. */}
          <div className="mb-20 grid items-center gap-10 lg:hidden lg:grid-cols-[1fr_1.3fr] lg:gap-14">
            <div className="order-1 lg:order-2">
              <div className="overflow-hidden rounded-3xl border border-border bg-card p-2 shadow-md">
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
                    <Image
                      src="/enhance/beforeEnhance.png"
                      alt="House photo before enhance — heavily pixelated, low detail in brick and foliage"
                      fill
                      sizes="50vw"
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow">
                      Before
                    </span>
                  </div>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
                    <Image
                      src="/enhance/afterEnhance.png"
                      alt="House photo after enhance — sharp brick pavers, stone, and leaves recovered"
                      fill
                      sizes="50vw"
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground shadow">
                      After
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-2 lg:order-1">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Enhance
              </p>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Soft photo? Sharpen it.
              </h3>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                Customer sent a phone snap that&rsquo;s a little blurry, low-res, or
                grainy? Enhance recovers fine detail, sharpens textures, and lifts
                noise — without changing the scene. Every surface reads clearly
                before you generate the after.
              </p>
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-border">
                <Sparkles className="size-3.5 text-brand" aria-hidden />
                One click · Soft → Sharp
              </p>
            </div>
          </div>

          <div className="mb-20 hidden lg:block">
            <div className="mx-auto mb-8 max-w-2xl text-center">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Enhance
              </p>
              <h3 className="text-3xl font-bold tracking-tight">
                Soft photo? Sharpen it.
              </h3>
              <p className="mt-4 text-lg text-muted-foreground">
                Customer sent a phone snap that&rsquo;s a little blurry, low-res, or
                grainy? Enhance recovers fine detail, sharpens textures, and lifts
                noise — without changing the scene. Every surface reads clearly
                before you generate the after.
              </p>
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-border">
                <Sparkles className="size-3.5 text-brand" aria-hidden />
                One click · Soft → Sharp
              </p>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted shadow-md">
                <Image
                  src="/enhance/beforeEnhance.png"
                  alt="House photo before enhance — heavily pixelated, low detail in brick and foliage"
                  fill
                  sizes="50vw"
                  className="object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold shadow">
                  Before
                </span>
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted shadow-md">
                <Image
                  src="/enhance/afterEnhance.png"
                  alt="House photo after enhance — sharp brick pavers, stone, and leaves recovered"
                  fill
                  sizes="50vw"
                  className="object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground shadow">
                  After
                </span>
              </div>
            </div>
          </div>

          {/* ── Feature B — Custom Prompt ────────────────────────────────── */}
          {/* Mobile (< lg): original side-by-side layout — copy + small image card.
              Desktop (lg+): copy centered on top, big image pair full width below. */}
          <div className="mb-20 grid items-center gap-10 lg:hidden lg:grid-cols-[1fr_1.3fr] lg:gap-14">
            <div className="order-1 lg:order-2">
              <div className="overflow-hidden rounded-3xl border border-border bg-card p-2 shadow-md">
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
                    <Image
                      src="/customPrompt/beforeCustom.png"
                      alt="House before custom prompt"
                      fill
                      sizes="50vw"
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow">
                      Before
                    </span>
                  </div>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
                    <Image
                      src="/customPrompt/afterCustom.png"
                      alt="House after custom prompt — typed material rendered onto the home"
                      fill
                      sizes="50vw"
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground shadow">
                      After
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-2 lg:order-1">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Custom Prompt
              </p>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Describe any material. We&rsquo;ll render it.
              </h3>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                Selling a finish we don&rsquo;t have in the catalog? Type it.
                {" "}&ldquo;Charcoal limestone with copper trim,&rdquo;{" "}
                &ldquo;reclaimed barn-wood siding,&rdquo;{" "}
                &ldquo;rust-patina standing seam.&rdquo; Plain English. No preset needed.
              </p>

              <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
                <Sparkles className="size-4 shrink-0 text-brand" aria-hidden />
                <span className="flex-1 truncate font-mono text-sm text-foreground">
                  add a modern swimming pool
                </span>
                <CornerDownLeft
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </div>
            </div>
          </div>

          <div className="mb-20 hidden lg:block">
            <div className="mx-auto mb-8 max-w-2xl text-center">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Custom Prompt
              </p>
              <h3 className="text-3xl font-bold tracking-tight">
                Describe any material. We&rsquo;ll render it.
              </h3>
              <p className="mt-4 text-lg text-muted-foreground">
                Selling a finish we don&rsquo;t have in the catalog? Type it.
                {" "}&ldquo;Charcoal limestone with copper trim,&rdquo;{" "}
                &ldquo;reclaimed barn-wood siding,&rdquo;{" "}
                &ldquo;rust-patina standing seam.&rdquo; Plain English. No preset needed.
              </p>
              <div className="mx-auto mt-6 flex max-w-md items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
                <Sparkles className="size-4 shrink-0 text-brand" aria-hidden />
                <span className="flex-1 truncate text-left font-mono text-sm text-foreground">
                  add a modern swimming pool
                </span>
                <CornerDownLeft
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-border bg-muted shadow-md">
                <Image
                  src="/customPrompt/beforeCustom.png"
                  alt="House before custom prompt"
                  fill
                  sizes="50vw"
                  className="object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold shadow">
                  Before
                </span>
              </div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-border bg-muted shadow-md">
                <Image
                  src="/customPrompt/afterCustom.png"
                  alt="House after custom prompt — typed material rendered onto the home"
                  fill
                  sizes="50vw"
                  className="object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground shadow">
                  After
                </span>
              </div>
            </div>
          </div>

          {/* ── Feature C — Find by Address ──────────────────────────────── */}
          <div className="mb-20 grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Find by Address
              </p>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                No photo? Just type the address.
              </h3>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                An autocomplete dropdown helps you land on the right place. We pull
                three Street View angles of the house, you pick the best one, and
                our cleanup pass runs automatically. Zero copy-paste from Google Maps.
              </p>
            </div>

            {/* Static mockup of the dashboard address search */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-md">
              <p className="mb-1 text-sm font-medium">Property address</p>
              <div className="relative">
                <div className="flex items-center gap-2 rounded-lg border border-brand bg-background px-3 py-2 ring-1 ring-brand">
                  <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex-1 text-sm text-foreground">123 Main</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                    Find house
                  </span>
                </div>

                <ul className="mt-2 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
                  {[
                    { main: "123 Main Street", sec: "Springfield, IL, USA" },
                    { main: "123 Main Avenue", sec: "Burlington, VT, USA", active: true },
                    { main: "123 Main Road", sec: "Bend, OR, USA" },
                  ].map((p, idx) => (
                    <li
                      key={idx}
                      className={cn(
                        "flex items-start gap-2 px-3 py-2 text-sm",
                        p.active && "bg-muted",
                      )}
                    >
                      <MapPin
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-foreground">{p.main}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {p.sec}
                        </span>
                      </span>
                    </li>
                  ))}
                  <li className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">
                    Powered by Google
                  </li>
                </ul>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {(["Left", "Front", "Right"] as const).map((label) => (
                  <div
                    key={label}
                    className="relative aspect-[3/2] overflow-hidden rounded-xl border border-border bg-muted/60"
                  >
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1 text-[11px] font-medium text-white">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-tight text-muted-foreground">
                Imagery © Google. Pick an angle, cleanup runs automatically.
              </p>
            </div>
          </div>

          {/* ── Feature D — Custom Categories ────────────────────────────── */}
          <div>
            <div className="mb-6 text-center">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                Custom Categories
              </p>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Build your own catalog.
              </h3>
              <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
                Got a paver line we don&rsquo;t ship? A landscaping material? An
                exterior-trim product nobody else sells? Spin up a category in
                30 seconds. Your whole team sees it. Customers see it on share pages.
              </p>
            </div>

            <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-6 sm:p-8">
              <p className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Built-in · {DEFAULT_VISIBLE_CATEGORIES.length} default · {CATEGORIES.length} total
              </p>

              <div className="mb-6 space-y-3">
                {BUILTIN_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.ids.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-foreground"
                        >
                          {categoryLabel(id)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-brand">
                Yours
              </p>
              <div className="flex flex-wrap gap-2">
                {["Trex Decking", "Cedar Shake", "Acme Pavers — Tuscan Series"].map(
                  (c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3.5 py-1.5 text-sm font-medium text-brand"
                    >
                      <Plus className="size-3.5" aria-hidden />
                      {c}
                    </span>
                  ),
                )}
              </div>
              <p className="mt-6 text-center text-sm text-muted-foreground">
                {CATEGORIES.length} built-in spanning exterior, outdoor &amp; interior · everything else is yours.
              </p>
            </div>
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
                ${PLAN.monthly}/month + tax covers your whole team:{" "}
                {PLAN.generationsLabel.toLowerCase()} generations, every category, custom prompts,
                address search, cleanup, and enhance baked in. Start with a{" "}
                {PLAN.trialDays}-day free trial — no credit card.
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
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-semibold">{PLAN.name}</h3>
                <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand">
                  {PLAN.trialDays}-day free trial
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-bold tracking-tight">${PLAN.monthly}</span>
                <span className="text-sm text-muted-foreground">/ month + tax</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {PLAN.generationsLabel} generations · all categories · whole team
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
          <p className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-background/20 bg-background/5 px-3.5 py-1.5 text-xs font-medium text-background/90 sm:text-sm">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden />
            Direct founder support · feature requests welcome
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
            className="relative min-h-0 w-full flex-1 cursor-zoom-out p-4"
            aria-label="Close fullscreen"
          >
            <Image src={overlay.url} alt={overlay.label} fill className="object-contain" />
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
