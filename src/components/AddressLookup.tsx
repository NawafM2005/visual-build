"use client";

import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { cn } from "@/lib/utils";

type CandidateId = "left" | "front" | "right";

type Candidate = {
  id: CandidateId;
  heading: number;
  dataUrl: string;
};

type Props = {
  onFile: (file: File) => void;
  className?: string;
};

const LABELS: Record<CandidateId, string> = {
  left: "Left angle",
  front: "Front",
  right: "Right angle",
};

export default function AddressLookup({ onFile, className }: Props) {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formattedAddress, setFormattedAddress] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);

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
    try {
      const res = await fetch(c.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `streetview-${c.id}.jpg`, {
        type: "image/jpeg",
      });
      onFile(file);
    } catch {
      setError("Couldn’t load that image. Pick another or try again.");
    }
  }

  return (
    <div className={cn("flex h-full w-full flex-col gap-3", className)}>
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-4">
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
          <div className="grid h-full grid-cols-1 gap-2 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="aspect-[3/2] animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : candidates.length > 0 ? (
          <div className="flex h-full flex-col gap-2">
            {formattedAddress && (
              <p className="text-sm font-medium text-foreground">
                {formattedAddress}
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5 text-left text-xs font-medium text-white">
                    {LABELS[c.id]}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Imagery © Google. The Google watermark must remain on the image.
            </p>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 p-6 text-center">
            <MapPin
              className="mb-2 size-8 text-muted-foreground"
              aria-hidden
            />
            <p className="text-sm font-medium">Search any property address</p>
            <p className="mt-1 text-xs text-muted-foreground">
              No photo on hand? We’ll fetch one from Street View.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
