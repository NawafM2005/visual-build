"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { TRY_ENABLED } from "@/components/TryConfigurator";
import ImageUploader from "@/components/ImageUploader";
import HouseViewer from "@/components/HouseViewer";
import TryConfigurator from "@/components/TryConfigurator";

const GENERATE_TIMEOUT_MS = 60_000;
const EXPECTED_MS = 25_000;

type Props = {
  initialCount: number;
  sampleImages: string[];
};

export default function TryClient({ initialCount, sampleImages }: Props) {
  const [count, setCount] = useState(Math.min(2, initialCount));
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedSampleUrl, setSelectedSampleUrl] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("roof");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const originalUrl = previewUrl ?? selectedSampleUrl;
  const categoryEnabled = TRY_ENABLED.has(selectedCategory);
  const canGenerate = !!originalUrl && !!selectedOption && categoryEnabled && count < 2 && !isGenerating;
  const remaining = 2 - count;

  function handleFile(file: File) {
    setUploadedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setSelectedSampleUrl(null);
    setGeneratedUrl(null);
  }

  function handleSample(url: string) {
    setSelectedSampleUrl(url);
    setUploadedFile(null);
    setPreviewUrl(null);
    setGeneratedUrl(null);
  }

  function handleCategoryChange(id: CategoryId) {
    setSelectedCategory(id);
    setSelectedOption(null);
  }

  async function handleGenerate() {
    if (!canGenerate || !originalUrl) return;
    setIsGenerating(true);
    setError(null);
    setProgress(0);

    const start = Date.now();
    tickRef.current = setInterval(() => {
      setProgress(Math.min(95, ((Date.now() - start) / EXPECTED_MS) * 100));
    }, 200);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);

    try {
      let imageFile: File;
      if (uploadedFile) {
        imageFile = uploadedFile;
      } else {
        const res = await fetch(selectedSampleUrl!);
        const blob = await res.blob();
        imageFile = new File([blob], "sample.jpg", { type: blob.type || "image/jpeg" });
      }

      const form = new FormData();
      form.append("image", imageFile);
      form.append("categoryId", selectedCategory);
      form.append("optionId", selectedOption!);

      const res = await fetch("/api/try", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      if (res.status === 429) {
        setCount(2);
        setError("You've used both free tries.");
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
      }

      const blob = await res.blob();
      setGeneratedUrl(URL.createObjectURL(blob));
      setCount((c) => c + 1);
      toast.success("Done! See your result above.");
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setError("Generation timed out. Please try again.");
      } else {
        const msg = (err as Error).message ?? "Something went wrong.";
        setError(msg);
        toast.error(msg);
      }
    } finally {
      clearTimeout(timeout);
      if (tickRef.current) clearInterval(tickRef.current);
      setIsGenerating(false);
      setProgress(0);
      abortRef.current = null;
    }
  }

  return (
    <>
      {/*
        Mobile:  natural-height stacking — image → configurator → sticky generate
        Desktop: side-by-side viewport-locked panels (handled by layout.tsx h-dvh)
      */}
      <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row">

        {/* ── Left: image panel ───────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 p-4 lg:min-h-0 lg:flex-1 lg:basis-[60%] lg:p-6">

          {/* Sample thumbnails with scroll-fade indicator */}
          {sampleImages.length > 0 && (
            <div className="relative shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <span className="shrink-0 text-xs text-muted-foreground">Sample:</span>
                {sampleImages.map((url) => {
                  const active = selectedSampleUrl === url;
                  return (
                    <button
                      key={url}
                      type="button"
                      onClick={() => handleSample(url)}
                      aria-pressed={active}
                      className={cn(
                        "relative shrink-0 overflow-hidden rounded-lg ring-2 transition",
                        active ? "ring-brand" : "ring-transparent hover:ring-border",
                      )}
                      style={{ width: 72, height: 52 }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="size-full object-cover" />
                    </button>
                  );
                })}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent" />
            </div>
          )}

          {/* Image area:  aspect-video on mobile, fills height on desktop */}
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-border bg-muted lg:aspect-auto lg:min-h-0 lg:flex-1">
            {originalUrl ? (
              <HouseViewer
                originalUrl={originalUrl}
                generatedUrl={generatedUrl}
                className="h-full"
                onClickBefore={() => setOverlay({ url: originalUrl, label: "Before" })}
                onClickAfter={
                  generatedUrl
                    ? () => setOverlay({ url: generatedUrl, label: "After" })
                    : undefined
                }
              />
            ) : (
              <ImageUploader onFile={handleFile} className="h-full" />
            )}
          </div>

          {/* Swap to own photo when a sample is active */}
          {selectedSampleUrl && (
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedSampleUrl(null);
                  setUploadedFile(null);
                  setPreviewUrl(null);
                  setGeneratedUrl(null);
                }}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                Upload your own photo instead
              </button>
            </div>
          )}
        </div>

        {/* ── Right: configurator + generate ──────────────────────────────── */}
        <div className="flex flex-col border-t border-border lg:min-h-0 lg:basis-[40%] lg:border-l lg:border-t-0">

          {/* Options area: natural height on mobile, scrollable on desktop */}
          <div className="p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:p-6">
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">Free Trial</p>
              <h2 className="mt-0.5 text-lg font-semibold">Pick a material</h2>
            </div>

            <TryConfigurator
              selectedCategory={selectedCategory}
              onCategoryChange={handleCategoryChange}
              selectedOption={selectedOption}
              onOptionChange={setSelectedOption}
            />
          </div>

          {/* Generate area: sticky to viewport bottom on mobile, static on desktop */}
          <div className="sticky bottom-0 shrink-0 border-t border-border bg-background/95 p-4 backdrop-blur lg:static lg:p-5">

            {isGenerating && (
              <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-brand transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            {error && (
              <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}{" "}
                {count >= 2 && (
                  <Link href="/contact" className="font-medium underline-offset-2 hover:underline">
                    Get set up →
                  </Link>
                )}
              </p>
            )}

            {count >= 2 ? (
              <Link
                href="/contact"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition hover:opacity-90"
              >
                Ready for the real thing? Get set up
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            ) : (
              <>
                <p className="mb-2 text-xs text-muted-foreground">
                  {remaining} free {remaining === 1 ? "generation" : "generations"} remaining
                  {!categoryEnabled && " · select roof or driveway to generate"}
                </p>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!canGenerate}
                  className={cn(
                    "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold transition",
                    "bg-brand text-brand-foreground hover:opacity-90",
                    "disabled:cursor-not-allowed disabled:opacity-40",
                  )}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-5 animate-spin" aria-hidden />
                      Generating… (~30s)
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-5" aria-hidden />
                      Generate
                    </>
                  )}
                </button>
              </>
            )}

            <p className="mt-3 text-center text-xs text-muted-foreground">
              No account needed ·{" "}
              <Link href="/contact" className="underline-offset-2 hover:underline">
                Get set up
              </Link>{" "}
              for unlimited &amp; all categories
            </p>
          </div>
        </div>
      </div>

      {/* Fullscreen overlay */}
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
    </>
  );
}
