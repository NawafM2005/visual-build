"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const EXPECTED_CLEANUP_MS = 25_000;
// Sits 5s above the server's 110s internal deadline so the server's
// structured 503/504 response reaches the client before we abort.
const CLEANUP_TIMEOUT_MS = 115_000;

const AUTOCOMPLETE_DEBOUNCE_MS = 250;
const AUTOCOMPLETE_MIN_CHARS = 3;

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

type Prediction = {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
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

function newSessionToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function AddressLookup({ onCleaned, className }: Props) {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupElapsed, setCleanupElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [formattedAddress, setFormattedAddress] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const cleanupAbortRef = useRef<AbortController | null>(null);

  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autocompleteAbortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      cleanupAbortRef.current?.abort();
      autocompleteAbortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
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

  // Click outside closes the dropdown.
  useEffect(() => {
    if (!showDropdown) return;
    function onDocMouseDown(e: MouseEvent) {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [showDropdown]);

  const cleanupProgressPct = Math.min(
    95,
    (cleanupElapsed * 1000 / EXPECTED_CLEANUP_MS) * 100,
  );

  function ensureSessionToken(): string {
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = newSessionToken();
    }
    return sessionTokenRef.current;
  }

  async function fetchPredictions(query: string) {
    autocompleteAbortRef.current?.abort();
    const controller = new AbortController();
    autocompleteAbortRef.current = controller;
    try {
      const res = await fetch("/api/places-autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: query,
          sessionToken: ensureSessionToken(),
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        // Quietly drop autocomplete failures — don't block the user from
        // submitting freeform text on Enter.
        return;
      }
      const json = (await res.json()) as { predictions?: Prediction[] };
      if (controller.signal.aborted) return;
      const next = json.predictions ?? [];
      setPredictions(next);
      setHighlightedIndex(-1);
      setShowDropdown(next.length > 0);
    } catch {
      // Aborted or network error — ignore silently.
    }
  }

  function onAddressChange(next: string) {
    const trimmed = next.slice(0, 250);
    setAddress(trimmed);
    // Any edit invalidates a prior pick.
    if (selectedPlaceId) setSelectedPlaceId(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (trimmed.trim().length < AUTOCOMPLETE_MIN_CHARS) {
      autocompleteAbortRef.current?.abort();
      setPredictions([]);
      setShowDropdown(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      void fetchPredictions(trimmed.trim());
    }, AUTOCOMPLETE_DEBOUNCE_MS);
  }

  function pickPrediction(p: Prediction) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    autocompleteAbortRef.current?.abort();
    setAddress(p.description);
    setSelectedPlaceId(p.placeId);
    setPredictions([]);
    setShowDropdown(false);
    setHighlightedIndex(-1);
    // Rotate session token — Google's contract is one token per
    // autocomplete-to-selection session.
    sessionTokenRef.current = null;
    void submit({ placeId: p.placeId });
  }

  async function submit(override?: { placeId?: string }) {
    const effectivePlaceId = override?.placeId ?? selectedPlaceId;
    const trimmed = address.trim();
    if (!effectivePlaceId && trimmed.length < 5) {
      setError("Enter a full street address.");
      return;
    }
    setLoading(true);
    setError(null);
    setCandidates([]);
    setFormattedAddress(null);
    setShowDropdown(false);
    try {
      const payload: Record<string, string> = effectivePlaceId
        ? { placeId: effectivePlaceId }
        : { address: trimmed };
      const res = await fetch("/api/street-view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (loading) return;
    if (showDropdown && predictions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((i) => (i + 1) % predictions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((i) =>
          i <= 0 ? predictions.length - 1 : i - 1,
        );
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setShowDropdown(false);
        return;
      }
      if (e.key === "Enter") {
        if (highlightedIndex >= 0 && highlightedIndex < predictions.length) {
          e.preventDefault();
          pickPrediction(predictions[highlightedIndex]);
          return;
        }
      }
    }
    if (e.key === "Enter") {
      e.preventDefault();
      void submit();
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
            usedBackupModel?: boolean;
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
      if (json.usedBackupModel) {
        toast.info(
          "Used backup model for cleanup — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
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
          <div ref={containerRef} className="relative flex-1">
            <MapPin
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id="address-lookup-input"
              type="text"
              value={address}
              onChange={(e) => onAddressChange(e.target.value)}
              onFocus={() => {
                if (predictions.length > 0) setShowDropdown(true);
              }}
              onKeyDown={onInputKeyDown}
              placeholder="123 Main St, Springfield, IL"
              disabled={loading}
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showDropdown && predictions.length > 0}
              aria-controls="address-autocomplete-list"
              className="block w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-60"
            />

            {showDropdown && predictions.length > 0 && !loading && (
              <ul
                id="address-autocomplete-list"
                role="listbox"
                className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-card shadow-md"
              >
                {predictions.map((p, idx) => {
                  const isActive = idx === highlightedIndex;
                  return (
                    <li
                      key={p.placeId}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        // Prevent input blur before click handler runs.
                        e.preventDefault();
                        pickPrediction(p);
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={cn(
                        "flex cursor-pointer items-start gap-2 px-3 py-2 text-sm",
                        isActive ? "bg-muted" : "hover:bg-muted",
                      )}
                    >
                      <MapPin
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-foreground">
                          {p.mainText}
                        </span>
                        {p.secondaryText && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.secondaryText}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
                <li
                  aria-hidden
                  className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground"
                >
                  Powered by Google
                </li>
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={
              loading ||
              (!selectedPlaceId && address.trim().length < 5)
            }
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
