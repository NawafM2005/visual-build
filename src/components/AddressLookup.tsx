"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const EXPECTED_CLEANUP_MS = 25_000;
// Sits 5s above the server's 110s internal deadline so the server's
// structured 503/504 response reaches the client before we abort.
const CLEANUP_TIMEOUT_MS = 115_000;

type CandidateId = "left" | "front" | "right";

type Candidate = {
  id: CandidateId;
  heading: number;
  dataUrl: string;
};

export type CleanedProject = {
  projectId: string;
  projectName: string;
  originalUrl: string;
  isNewProject: boolean;
};

type Props = {
  onCleaned: (payload: CleanedProject) => void;
  className?: string;
};

const LABELS: Record<CandidateId, string> = {
  left: "Left angle",
  front: "Front",
  right: "Right angle",
};

export default function AddressLookup({ onCleaned, className }: Props) {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupElapsed, setCleanupElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [formattedAddress, setFormattedAddress] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const cleanupAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      cleanupAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!cleaning) {
      setCleanupElapsed(0);
      return;
    }
    const start = Date.now();
    const id = setInterval(
      () => setCleanupElapsed(Math.floor((Date.now() - start) / 1000)),
      250,
    );
    return () => clearInterval(id);
  }, [cleaning]);

  const cleanupProgressPct = Math.min(
    95,
    (cleanupElapsed * 1000 / EXPECTED_CLEANUP_MS) * 100,
  );

  async function submit() {
    const trimmed = address.trim();
    if (trimmed.length < 5) {
      setError("Enter a full street address.");
      return;
    }
    setLoading(true);
    setError(null);
    setCandidates([]);
    setFormattedAddress(null);
    try {
      const res = await fetch("/api/street-view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: trimmed }),
      });
      const json = (await res.json()) as
        | {
            formattedAddress: string;
            candidates: Candidate[];
            attribution: string;
          }
        | { error: string };
      if (!res.ok || "error" in json) {
        setError(("error" in json && json.error) || "Address lookup failed.");
        return;
      }
      setFormattedAddress(json.formattedAddress);
      setCandidates(json.candidates);
    } catch {
      setError("Couldn’t reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function pick(c: Candidate) {
    // Stale-call guard: ignore extra clicks while a cleanup is in flight.
    if (cleaning) return;

    setError(null);
    let rawFile: File;
    try {
      const res = await fetch(c.dataUrl);
      const blob = await res.blob();
      rawFile = new File([blob], `streetview-${c.id}.jpg`, {
        type: "image/jpeg",
      });
    } catch {
      setError("Couldn’t load that image. Pick another or try again.");
      return;
    }

    setCleaning(true);
    const controller = new AbortController();
    cleanupAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), CLEANUP_TIMEOUT_MS);

    try {
      const form = new FormData();
      form.append("image", rawFile);
      const res = await fetch("/api/preprocess-image", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const json = (await res.json()) as
        | {
            projectId: string;
            projectName: string;
            originalUrl: string;
            isNewProject: boolean;
          }
        | { error: string; code?: string };
      if (!res.ok || "error" in json) {
        const code = "code" in json ? json.code : undefined;
        const msg =
          code === "MODEL_UNAVAILABLE"
            ? "The image model is busy right now. Try again in a moment."
            : code === "MODEL_TIMEOUT"
            ? "Cleanup is taking too long. Try again in a moment."
            : ("error" in json && json.error) || "Cleanup failed";
        throw new Error(msg);
      }
      onCleaned({
        projectId: json.projectId,
        projectName: json.projectName,
        originalUrl: json.originalUrl,
        isNewProject: json.isNewProject,
      });
    } catch (err) {
      const aborted = controller.signal.aborted;
      const msg = aborted
        ? "Cleanup took too long. Pick another angle or try again."
        : err instanceof Error
        ? err.message
        : "Couldn’t clean up the photo. Pick another angle or try again.";
      toast.error(msg);
      // Stay on the address tab so the user can retry with another thumbnail.
      // Do NOT push a raw uncleaned image to the dashboard — that would
      // bypass the cleanup pipeline and write an inconsistent project.
    } finally {
      clearTimeout(timeoutId);
      cleanupAbortRef.current = null;
      setCleaning(false);
    }
  }

  return (
    <div className={cn("relative flex h-full w-full flex-col gap-3", className)}>
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-3 sm:p-4">
        <label
          htmlFor="address-lookup-input"
          className="mb-1 block text-sm font-medium"
        >
          Property address
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MapPin
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id="address-lookup-input"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value.slice(0, 250))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) {
                  e.preventDefault();
                  void submit();
                }
              }}
              placeholder="123 Main St, Springfield, IL"
              disabled={loading}
              className="block w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
            />
          </div>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={loading || address.trim().length < 5}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Search className="size-4" aria-hidden />
            )}
            {loading ? "Searching" : "Find house"}
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          We’ll pull a Street View photo for that address. Pick the angle that
          best shows the part you want to redesign.
        </p>
        {error && (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {loading ? (
          <div className="grid h-full grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="aspect-[3/2] animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : candidates.length > 0 ? (
          <div className="flex h-full min-h-0 flex-col gap-2">
            {formattedAddress && (
              <p className="break-words text-sm font-medium text-foreground">
                {formattedAddress}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void pick(c)}
                  className="group relative aspect-[3/2] overflow-hidden rounded-xl border border-border bg-muted transition hover:border-brand hover:shadow-md focus:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand"
                  aria-label={`Use ${LABELS[c.id]} view`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.dataUrl}
                    alt={`${LABELS[c.id]} view of the house`}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1 text-left text-[11px] font-medium text-white sm:text-xs">
                    {LABELS[c.id]}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] leading-tight text-muted-foreground">
              Imagery © Google. The Google watermark must remain on the image.
            </p>
          </div>
        ) : (
          <div className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-center sm:p-6">
            <MapPin
              className="mb-2 size-7 text-muted-foreground sm:size-8"
              aria-hidden
            />
            <p className="text-sm font-medium">Search any property address</p>
            <p className="mt-1 text-xs text-muted-foreground">
              No photo on hand? We’ll fetch one from Street View.
            </p>
          </div>
        )}
      </div>

      {cleaning && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-background/90 p-4 text-center backdrop-blur-sm">
          <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
          <div className="flex flex-col items-center gap-1">
            <p className="text-sm font-semibold">
              Cleaning up the photo…{" "}
              <span className="tabular-nums text-muted-foreground">
                {cleanupElapsed}s
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              Removing trees and framing the house. Usually 15–25 seconds.
            </p>
          </div>
          <div className="h-1 w-48 max-w-[80%] overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-brand transition-[width] duration-300 ease-out"
              style={{ width: `${cleanupProgressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
