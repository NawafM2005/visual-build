"use client";

import { useEffect } from "react";
import { Loader2, Sparkles, Wand2, X } from "lucide-react";
import { loadingCopy } from "@/lib/utils";

export type CleanupPhase = "intro" | "running" | "preview" | "committing";

type Props = {
  open: boolean;
  phase: CleanupPhase;
  beforeUrl: string | null;
  cleanedUrl: string | null;
  elapsed: number;
  progressPct: number;
  onStart: () => void;
  onReplace: () => void;
  onKeep: () => void;
  onCancel: () => void;
};

export default function CleanupModal({
  open,
  phase,
  beforeUrl,
  cleanedUrl,
  elapsed,
  progressPct,
  onStart,
  onReplace,
  onKeep,
  onCancel,
}: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && (phase === "intro" || phase === "preview")) {
        onCancel();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, phase, onCancel]);

  if (!open) return null;

  const busy = phase === "running" || phase === "committing";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cleanup-modal-title"
      onClick={() => {
        if (phase === "intro" || phase === "preview") onCancel();
      }}
    >
      <div
        className="relative w-full max-w-3xl rounded-2xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {!busy && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}

        <div className="flex items-center gap-2">
          <Wand2 className="size-5 text-brand" aria-hidden />
          <h2 id="cleanup-modal-title" className="text-base font-semibold">
            {phase === "preview" ? "Cleanup complete" : "Cleanup photo"}
          </h2>
        </div>

        {phase === "intro" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              Cleanup removes trees and foliage that block the house, centers
              the house in the frame, and upscales the image to be clearer.
              The &quot;Find by address&quot; option does this automatically on
              every Street View photo.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              This counts as 1 use of your monthly cap. After it finishes
              you&apos;ll see the result and can choose whether to replace the
              original.
            </p>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90"
              >
                <Sparkles className="size-4" aria-hidden />
                Start cleanup
              </button>
            </div>
          </>
        )}

        {phase === "running" && (() => {
          const copy = loadingCopy("Cleaning up", elapsed);
          return (
            <div className="mt-6 flex flex-col items-center justify-center gap-4 py-8">
              <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
              <div className="flex flex-col items-center gap-1 text-center">
                <p className="text-sm font-semibold">
                  {copy.headline}{" "}
                  <span className="tabular-nums text-muted-foreground">
                    {elapsed}s
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">{copy.sub}</p>
              </div>
              <div className="h-1 w-48 max-w-[80%] overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-brand transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          );
        })()}

        {phase === "preview" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              Compare the original with the cleaned version. Replace the
              original if you like the result, or keep the original to discard
              the cleanup.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <PreviewPane label="Original" src={beforeUrl} />
              <PreviewPane label="Cleaned" src={cleanedUrl} />
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onKeep}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Keep original
              </button>
              <button
                type="button"
                onClick={onReplace}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90"
              >
                Replace original
              </button>
            </div>
          </>
        )}

        {phase === "committing" && (
          <div className="mt-6 flex flex-col items-center justify-center gap-3 py-8">
            <Loader2 className="size-7 animate-spin text-brand" aria-hidden />
            <p className="text-sm font-semibold">Saving…</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PreviewPane({ label, src }: { label: string; src: string | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-muted">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={label}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
      </div>
    </div>
  );
}
