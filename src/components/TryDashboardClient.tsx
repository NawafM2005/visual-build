"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ImageIcon,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import HouseViewer from "@/components/HouseViewer";
import TryDashboardConfigurator from "@/components/TryDashboardConfigurator";
import TryPhotoSourcePanel from "@/components/TryPhotoSourcePanel";
import { type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";

const ACTION_TIMEOUT_MS = 120_000;
const EXPECTED_GENERATE_MS = 25_000;
const EXPECTED_CLEANUP_MS = 30_000;
const MAX_TRIES = 3;

type Props = {
  initialCount: number;
};

type Original = {
  url: string;
  file: File;
};

function friendlyError(status: number, raw: string, code?: string): string {
  if (code === "MODEL_UNAVAILABLE")
    return "The image model is busy right now. Try again in a moment.";
  if (code === "MODEL_TIMEOUT")
    return "The image model is taking too long. Try again in a moment.";
  if (status === 429) return "You've used your 3 free tries.";
  if (status === 0)
    return "Couldn't reach the server. Check your connection and retry.";
  return raw || "Something went wrong. Try again.";
}

async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

export default function TryDashboardClient({ initialCount }: Props) {
  const [count, setCount] = useState(Math.min(MAX_TRIES, Math.max(0, initialCount)));
  const [original, setOriginal] = useState<Original | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("roof");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Revoke blob URLs on unmount.
  useEffect(() => {
    return () => {
      if (original?.url.startsWith("blob:")) URL.revokeObjectURL(original.url);
      if (generatedUrl?.startsWith("blob:")) URL.revokeObjectURL(generatedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remaining = Math.max(0, MAX_TRIES - count);
  const isBusy = isGenerating || isCleaning;
  const capReached = count >= MAX_TRIES;

  const canGenerate =
    !!original && !!selectedOption && !capReached && !isBusy;
  const canCleanup = !!original && !capReached && !isBusy;

  const handleFile = useCallback((file: File) => {
    if (original?.url.startsWith("blob:")) URL.revokeObjectURL(original.url);
    if (generatedUrl?.startsWith("blob:")) URL.revokeObjectURL(generatedUrl);
    setGeneratedUrl(null);
    setError(null);
    setOriginal({ url: URL.createObjectURL(file), file });
  }, [original, generatedUrl]);

  const handlePicked = useCallback(async (dataUrl: string) => {
    if (original?.url.startsWith("blob:")) URL.revokeObjectURL(original.url);
    if (generatedUrl?.startsWith("blob:")) URL.revokeObjectURL(generatedUrl);
    setGeneratedUrl(null);
    setError(null);
    try {
      const file = await dataUrlToFile(dataUrl, "streetview.jpg");
      setOriginal({ url: dataUrl, file });
    } catch {
      setError("Couldn't load that Street View image. Try another angle.");
    }
  }, [original, generatedUrl]);

  function handleNewPhoto() {
    if (isBusy) return;
    if (original?.url.startsWith("blob:")) URL.revokeObjectURL(original.url);
    if (generatedUrl?.startsWith("blob:")) URL.revokeObjectURL(generatedUrl);
    setOriginal(null);
    setGeneratedUrl(null);
    setSelectedOption(null);
    setError(null);
  }

  function startTick(expectedMs: number) {
    const start = Date.now();
    setProgress(0);
    tickRef.current = setInterval(() => {
      setProgress(Math.min(95, ((Date.now() - start) / expectedMs) * 100));
    }, 200);
  }

  function stopTick() {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    setProgress(0);
  }

  async function handleCleanup() {
    if (!canCleanup || !original) return;
    setIsCleaning(true);
    setError(null);
    startTick(EXPECTED_CLEANUP_MS);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), ACTION_TIMEOUT_MS);

    try {
      const form = new FormData();
      form.append("image", original.file);
      const res = await fetch("/api/try/cleanup", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      if (res.status === 429) {
        setCount(MAX_TRIES);
        setError("You've used your 3 free tries.");
        return;
      }
      if (!res.ok) {
        let serverMsg = "Cleanup failed";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const json = (await res.json()) as {
        cleanedDataUrl: string;
        usedBackupModel?: boolean;
      };

      const newFile = await dataUrlToFile(json.cleanedDataUrl, "cleaned.jpg");
      if (original.url.startsWith("blob:")) URL.revokeObjectURL(original.url);
      setOriginal({ url: json.cleanedDataUrl, file: newFile });
      setGeneratedUrl(null);
      setCount((c) => Math.min(MAX_TRIES, c + 1));
      toast.success("Cleanup complete!");
      if (json.usedBackupModel) {
        toast.info(
          "Used backup model — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
      }
    } catch (err) {
      const aborted = controller.signal.aborted;
      const msg = aborted
        ? "Cleanup took too long. Try again in a moment."
        : err instanceof Error
        ? err.message
        : "Cleanup failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      clearTimeout(timeout);
      stopTick();
      setIsCleaning(false);
      abortRef.current = null;
    }
  }

  async function handleGenerate() {
    if (!canGenerate || !original || !selectedOption) return;
    setIsGenerating(true);
    setError(null);
    startTick(EXPECTED_GENERATE_MS);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), ACTION_TIMEOUT_MS);

    try {
      const form = new FormData();
      form.append("image", original.file);
      form.append("categoryId", selectedCategory);
      form.append("optionId", selectedOption);

      const res = await fetch("/api/try", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      if (res.status === 429) {
        setCount(MAX_TRIES);
        setError("You've used your 3 free tries.");
        return;
      }
      if (!res.ok) {
        let serverMsg = "Generation failed";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const json = (await res.json()) as {
        outputDataUrl: string;
        usedBackupModel?: boolean;
      };
      if (generatedUrl?.startsWith("blob:")) URL.revokeObjectURL(generatedUrl);
      setGeneratedUrl(json.outputDataUrl);
      setCount((c) => Math.min(MAX_TRIES, c + 1));
      toast.success("Generation complete!");
      if (json.usedBackupModel) {
        toast.info(
          "Used backup model — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
      }
    } catch (err) {
      const aborted = controller.signal.aborted;
      const msg = aborted
        ? "Generation took too long. Try again in a moment."
        : err instanceof Error
        ? err.message
        : "Generation failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      clearTimeout(timeout);
      stopTick();
      setIsGenerating(false);
      abortRef.current = null;
    }
  }

  return (
    <>
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden lg:flex-row">
        {/* ── Photo section ─────────────────────────────────────────────── */}
        <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:basis-[60%]">
          {/* Top status bar (mirrors dashboard's project bar) */}
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2 lg:px-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Free preview
            </p>
            <div className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              <span className={cn("size-1.5 rounded-full", capReached ? "bg-destructive" : "bg-brand")} aria-hidden />
              {capReached
                ? "0 / 3 left"
                : `${remaining} / ${MAX_TRIES} left`}
            </div>
            {original && (
              <button
                type="button"
                onClick={handleNewPhoto}
                disabled={isBusy}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <ImageIcon className="size-3" aria-hidden />
                New photo
              </button>
            )}
          </div>

          {/* Main viewer / picker — fills remaining height like dashboard */}
          <div className="relative min-h-0 flex-1 p-3 lg:p-4">
            {original ? (
              <HouseViewer
                originalUrl={original.url}
                generatedUrl={generatedUrl}
                className="h-full"
                onClickBefore={() =>
                  setOverlay({ url: original.url, label: generatedUrl ? "Before" : "Photo" })
                }
                onClickAfter={
                  generatedUrl
                    ? () => setOverlay({ url: generatedUrl, label: "After" })
                    : undefined
                }
              />
            ) : (
              <TryPhotoSourcePanel
                onFile={handleFile}
                onPicked={handlePicked}
                className="h-full"
              />
            )}

            {isBusy && (
              <div className="absolute inset-3 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-background/85 p-4 text-center backdrop-blur-sm lg:inset-4">
                <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
                <p className="text-sm font-semibold">
                  {isCleaning ? "Cleaning up the photo…" : "Generating…"}
                </p>
                <div className="h-1 w-48 max-w-[80%] overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-brand transition-[width] duration-300 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Usually 15–30 seconds.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── Configurator aside (mirrors dashboard) ────────────────────── */}
        <aside className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-border bg-card lg:min-w-0 lg:basis-[40%] lg:border-l lg:border-t-0">
          {/* Desktop-only title row (matches dashboard's hidden lg:flex header) */}
          <div className="hidden shrink-0 flex-col gap-1 border-b border-border lg:flex lg:px-6 lg:py-5">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Customize
            </p>
            <h2 className="text-lg font-semibold tracking-tight">
              Pick a category, then a material
            </h2>
          </div>

          {/* Scrollable configurator content */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-3 lg:px-6 lg:pt-5">
            <TryDashboardConfigurator
              selectedCategory={selectedCategory}
              onCategoryChange={(id) => {
                setSelectedCategory(id);
                setSelectedOption(null);
              }}
              selectedOption={selectedOption}
              onOptionChange={setSelectedOption}
            />
          </div>

          {/* Sticky action bar at the bottom of the aside */}
          <div className="flex shrink-0 flex-col gap-1.5 border-t border-border bg-card px-4 py-2 lg:gap-2 lg:px-6 lg:py-4">
            {error && (
              <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
                {capReached && (
                  <>
                    {" "}
                    <Link
                      href="/contact"
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      Get set up →
                    </Link>
                  </>
                )}
              </p>
            )}

            {capReached ? (
              <Link
                href="/contact"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition hover:opacity-90"
              >
                Get set up — unlimited &amp; full dashboard
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCleanup}
                    disabled={!canCleanup}
                    className={cn(
                      "inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold transition",
                      "hover:bg-muted",
                      "disabled:cursor-not-allowed disabled:opacity-40",
                    )}
                    title="Remove trees, neighbors, and clutter"
                  >
                    {isCleaning ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Wand2 className="size-4" aria-hidden />
                    )}
                    Cleanup
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={!canGenerate}
                    className={cn(
                      "inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground transition",
                      "hover:opacity-90",
                      "disabled:cursor-not-allowed disabled:opacity-40",
                    )}
                  >
                    {isGenerating ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Sparkles className="size-4" aria-hidden />
                    )}
                    Generate
                  </button>
                </div>
                <p className="text-center text-[11px] text-muted-foreground">
                  No account needed ·{" "}
                  <Link href="/contact" className="underline-offset-2 hover:underline">
                    Get set up
                  </Link>{" "}
                  for unlimited
                </p>
              </div>
            )}
          </div>
        </aside>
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
            className="relative min-h-0 w-full flex-1 cursor-zoom-out p-4"
            aria-label="Close fullscreen"
          >
            <Image
              src={overlay.url}
              alt={overlay.label}
              fill
              unoptimized
              className="object-contain"
            />
          </button>
        </div>
      )}
    </>
  );
}
