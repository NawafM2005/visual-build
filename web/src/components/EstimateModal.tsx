"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Calculator, Loader2, X } from "lucide-react";
import type { Estimate } from "@/lib/pricing-tables/types";

export type EstimatePhase = "intro" | "running" | "result" | "error";

export type EstimateResponse = {
  estimate: Estimate;
  confidence: "normal" | "low";
  cached: boolean;
};

type Props = {
  open: boolean;
  initialCountry?: "US" | "CA";
  // The component fetches its own data — parent just supplies the generationId.
  generationId: string | null;
  onClose: () => void;
};

export default function EstimateModal({
  open,
  initialCountry = "US",
  generationId,
  onClose,
}: Props) {
  const [country, setCountry] = useState<"US" | "CA">(initialCountry);
  const [phase, setPhase] = useState<EstimatePhase>("intro");
  const [response, setResponse] = useState<EstimateResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset state when the modal transitions to open or the underlying
  // generation changes. Suppressing react-hooks/set-state-in-effect — this is
  // the "props changed, resync component state" pattern useEffect is built for.
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("intro");
    setResponse(null);
    setErrorMsg(null);
    setCountry(initialCountry);
  }, [open, generationId, initialCountry]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && phase !== "running") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, phase, onClose]);

  if (!open) return null;

  async function fetchEstimate() {
    if (!generationId) return;
    setPhase("running");
    setErrorMsg(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generationId, country }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Failed to compute estimate");
        setPhase("error");
        return;
      }
      setResponse(data as EstimateResponse);
      setPhase("result");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error");
      setPhase("error");
    }
  }

  function recalc(nextCountry: "US" | "CA") {
    setCountry(nextCountry);
    setResponse(null);
    setPhase("intro");
  }

  const closable = phase !== "running";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="estimate-modal-title"
      onClick={() => {
        if (closable) onClose();
      }}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {closable && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}

        <div className="flex items-center gap-2">
          <Calculator className="size-5 text-brand" aria-hidden />
          <h2 id="estimate-modal-title" className="text-base font-semibold">
            {phase === "result" ? "Quote estimate" : "Get an estimate"}
          </h2>
        </div>

        {phase === "intro" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              We&apos;ll analyze the generated photo to estimate the affected
              area, then apply typical 2026 materials + labor ranges to produce
              a low–high quote for this material.
            </p>
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-3 text-sm font-medium">
                Region
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value as "US" | "CA")}
                  className="rounded-md border border-border bg-card px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  <option value="US">United States (USD)</option>
                  <option value="CA">Canada (CAD)</option>
                </select>
              </label>
              <button
                type="button"
                onClick={fetchEstimate}
                disabled={!generationId}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90 disabled:opacity-50"
              >
                <Calculator className="size-4" aria-hidden />
                Estimate
              </button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Rough estimate based on photo analysis. Use a site visit for a
              binding quote.
            </p>
          </>
        )}

        {phase === "running" && (
          <div className="mt-6 flex flex-col items-center justify-center gap-3 py-10">
            <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
            <p className="text-sm font-semibold">Calculating…</p>
            <p className="text-xs text-muted-foreground">
              Analyzing photo and applying {country} pricing tables.
            </p>
          </div>
        )}

        {phase === "error" && (
          <>
            <p className="mt-3 text-sm text-destructive" role="alert">
              {errorMsg ?? "Something went wrong."}
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPhase("intro")}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Try again
              </button>
            </div>
          </>
        )}

        {phase === "result" && response && (
          <ResultView
            response={response}
            country={country}
            onRecalc={recalc}
          />
        )}
      </div>
    </div>
  );
}

function ResultView({
  response,
  country,
  onRecalc,
}: {
  response: EstimateResponse;
  country: "US" | "CA";
  onRecalc: (next: "US" | "CA") => void;
}) {
  const { estimate, confidence, cached } = response;
  const fmt = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: estimate.currency,
    maximumFractionDigits: 0,
  });

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 font-medium">
          {estimate.currency}
        </span>
        <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 font-medium">
          ~{Math.round(estimate.areaSqFt).toLocaleString()} sq ft
        </span>
        {confidence === "low" && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200">
            <AlertTriangle className="size-3" aria-hidden />
            Low confidence
          </span>
        )}
        {cached && (
          <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 font-medium text-muted-foreground">
            cached
          </span>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Line item</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit</th>
              <th className="px-3 py-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {estimate.materials.map((m, i) => (
              <tr key={i}>
                <td className="px-3 py-2">{m.label}</td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {m.qty.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {fmt.format(m.unitPrice)}/{m.unit}
                </td>
                <td className="px-3 py-2 text-right tabular-nums font-medium">
                  {fmt.format(m.subtotal)}
                </td>
              </tr>
            ))}
            <tr className="bg-muted/20">
              <td className="px-3 py-2 font-medium">Labor (installed)</td>
              <td className="px-3 py-2 text-right text-muted-foreground" colSpan={2}>
                range
              </td>
              <td className="px-3 py-2 text-right tabular-nums font-medium">
                {fmt.format(estimate.laborLow)} – {fmt.format(estimate.laborHigh)}
              </td>
            </tr>
            <tr className="bg-brand/5">
              <td className="px-3 py-2 text-sm font-semibold">Total range</td>
              <td className="px-3 py-2" colSpan={2}></td>
              <td className="px-3 py-2 text-right tabular-nums text-base font-bold">
                {fmt.format(estimate.totalLow)} – {fmt.format(estimate.totalHigh)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {estimate.notes && (
        <p className="mt-3 text-xs text-muted-foreground">{estimate.notes}</p>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        Rough estimate from photo analysis. Use a site visit for a binding
        quote.
      </p>

      <div className="mt-4 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          Region
          <select
            value={country}
            onChange={(e) => onRecalc(e.target.value as "US" | "CA")}
            className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="US">US (USD)</option>
            <option value="CA">CA (CAD)</option>
          </select>
        </div>
      </div>
    </>
  );
}
