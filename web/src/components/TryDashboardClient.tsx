"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ImageIcon,
  Loader2,
  RefreshCcw,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardConfigurator from "@/components/DashboardConfigurator";
import GenerateButton from "@/components/GenerateButton";
import HouseViewer from "@/components/HouseViewer";
import TryPhotoSourcePanel from "@/components/TryPhotoSourcePanel";
import TryLockedFreeformPanel from "@/components/TryLockedFreeformPanel";
import { cn, loadingCopy } from "@/lib/utils";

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

  const [selectedCategory, setSelectedCategory] = useState<string>("roof");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
    setElapsed(0);
    tickRef.current = setInterval(() => {
      const ms = Date.now() - start;
      setElapsed(Math.floor(ms / 1000));
      setProgress(Math.min(95, (ms / expectedMs) * 100));
    }, 200);
  }

  function stopTick() {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    setProgress(0);
    setElapsed(0);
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
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-background lg:flex-row">

        {/* ── Image panel ─────────────────────────────────────────────────── */}
        <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:basis-[65%]">

          {/* Top bar — replaces the dashboard's project bar */}
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2 lg:px-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Free preview
            </p>
            <div className="flex flex-1 items-center justify-center min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    capReached ? "bg-destructive" : "bg-brand",
                  )}
                  aria-hidden
                />
                {capReached ? "0 / 3 left" : `${remaining} / ${MAX_TRIES} left`}
              </span>
            </div>
            {original ? (
              <button
                type="button"
                onClick={handleNewPhoto}
                disabled={isBusy}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <ImageIcon className="size-3.5" aria-hidden />
                New photo
              </button>
            ) : (
              <span className="inline-flex w-[80px]" aria-hidden />
            )}
          </div>

          {/* Main viewer */}
          <div className="relative min-h-0 flex-1 p-3 lg:p-4">
            {original ? (
              <HouseViewer
                originalUrl={original.url}
                generatedUrl={generatedUrl}
                onClickBefore={() =>
                  setOverlay({ url: original.url, label: generatedUrl ? "Before" : "Photo" })
                }
                onClickAfter={
                  generatedUrl ? () => setOverlay({ url: generatedUrl, label: "After" }) : undefined
                }
              />
            ) : (
              <TryPhotoSourcePanel onFile={handleFile} onPicked={handlePicked} />
            )}

            {/* Generating / cleanup overlay — mirrors dashboard's pattern */}
            {isBusy && (() => {
              const copy = loadingCopy(isCleaning ? "Cleaning up" : "Generating", elapsed);
              return (
                <div className="absolute inset-3 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-background/85 backdrop-blur-sm lg:inset-4">
                  <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
                  <div className="flex flex-col items-center gap-1 text-center">
                    <p className="text-sm font-semibold">
                      {copy.headline}{" "}
                      <span className="tabular-nums text-muted-foreground">{elapsed}s</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{copy.sub}</p>
                  </div>
                  <div className="h-1 w-48 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-brand transition-[width] duration-300 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Desktop action bar — Cleanup + Different photo. Share/Download omitted. */}
          {original && (
            <div className="hidden shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-2 md:flex lg:px-5">
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCleanup}
                  disabled={!canCleanup}
                  aria-label="Cleanup photo — remove trees and upscale"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground shadow-sm transition hover:opacity-90 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Wand2 className="size-4" aria-hidden />
                  Cleanup
                </button>
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-2 text-sm text-muted-foreground hover:text-foreground">
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    disabled={isBusy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = "";
                    }}
                  />
                  <RefreshCcw className="size-4" aria-hidden />
                  Different photo
                </label>
              </div>
            </div>
          )}

          {original && generatedUrl && (
            <p className="hidden shrink-0 pb-1 text-center text-xs text-muted-foreground md:block">
              Visualization only. Actual results may vary.
            </p>
          )}
        </section>

        {/* ── Configurator aside ──────────────────────────────────────────── */}
        <aside
          className={cn(
            "min-h-0 flex-1 flex-col overflow-hidden border-t border-border bg-card lg:min-w-0 lg:basis-[35%] lg:border-l lg:border-t-0",
            original ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="hidden shrink-0 flex-col gap-1 border-b border-border lg:flex lg:px-6 lg:py-5">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Customize
            </p>
            <h2 className="text-lg font-semibold tracking-tight">
              Pick a category, then a material
            </h2>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-2 lg:min-w-0 lg:px-6 lg:pt-5">
            <DashboardConfigurator
              selectedCategory={selectedCategory}
              onCategoryChange={(id) => {
                setSelectedCategory(id);
                setSelectedOption(null);
              }}
              selectedOption={selectedOption}
              onOptionChange={setSelectedOption}
              hiddenCategoryIds={[]}
              hiddenOptionKeys={[]}
              customOptions={[]}
              customCategories={[]}
              freeformSlot={<TryLockedFreeformPanel />}
            />

            {/* Upsell line — what's not on the free preview */}
            <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
              Custom material library and custom categories are part of the paid
              plan.{" "}
              <Link
                href="/contact"
                className="font-medium text-brand underline-offset-4 hover:underline"
              >
                Get set up →
              </Link>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-1.5 border-t border-border bg-card px-4 py-1.5 lg:gap-2 lg:px-6 lg:py-4">
            {error && (
              <p
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {error}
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
              <GenerateButton
                onClick={handleGenerate}
                disabled={!canGenerate}
                isGenerating={isGenerating}
                className="py-2 text-sm lg:py-3 lg:text-base"
              />
            )}

            {!original && (
              <p className="text-center text-xs text-muted-foreground">
                Upload a photo to begin.
              </p>
            )}

            {/* Mobile action strip — Cleanup only */}
            {original && !capReached && (
              <div className="flex flex-wrap items-center gap-1.5 md:hidden">
                <button
                  type="button"
                  onClick={handleCleanup}
                  disabled={!canCleanup}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Wand2 className="size-3.5" aria-hidden />
                  Cleanup
                </button>
                <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    disabled={isBusy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = "";
                    }}
                  />
                  <RefreshCcw className="size-3.5" aria-hidden />
                  Different photo
                </label>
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
