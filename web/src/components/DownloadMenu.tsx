"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronUp, Download, FileText, Image as ImageIcon, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type DownloadMode = "image" | "pdf";
export type DownloadOptions = { includeEstimate: boolean; country: "US" | "CA" };

const STORAGE_KEY = "vb.downloadMode";
const ESTIMATE_KEY = "vb.pdfIncludeEstimate";
const COUNTRY_KEY = "vb.pdfEstimateCountry";
const POPOVER_MARGIN = 8; // px between trigger and popover

type Props = {
  size: "sm" | "md";
  onDownload: (mode: DownloadMode, opts?: DownloadOptions) => void | Promise<void>;
  disabled?: boolean;
  // When true, the PDF option offers an "Include cost estimate" toggle.
  estimateAvailable?: boolean;
};

type Coords = { top: number; left: number; placement: "above" | "below" };

export default function DownloadMenu({ size, onDownload, disabled, estimateAvailable }: Props) {
  const [mode, setMode] = useState<DownloadMode>("image");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [includeEstimate, setIncludeEstimate] = useState(false);
  const [country, setCountry] = useState<"US" | "CA">("US");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Portals need a real DOM. Mount marker so SSR doesn't try to render the portal.
  useEffect(() => setMounted(true), []);

  // Hydrate the persisted choices once on mount so the menu reflects them.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "pdf" || stored === "image") setMode(stored);
    if (window.localStorage.getItem(ESTIMATE_KEY) === "1") setIncludeEstimate(true);
    const c = window.localStorage.getItem(COUNTRY_KEY);
    if (c === "US" || c === "CA") setCountry(c);
  }, []);

  function toggleEstimate(next: boolean) {
    setIncludeEstimate(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ESTIMATE_KEY, next ? "1" : "0");
    }
  }

  function pickCountry(next: "US" | "CA") {
    setCountry(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(COUNTRY_KEY, next);
    }
  }

  // Compute popover position relative to the viewport when it opens.
  const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;

  useLayoutEffect(() => {
    if (!open || isMobile) return;

    function place() {
      const trigger = triggerRef.current;
      const pop = popoverRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const popH = pop?.offsetHeight ?? 180;
      const popW = pop?.offsetWidth ?? 240;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const roomAbove = rect.top;
      const roomBelow = vh - rect.bottom;
      const placement: "above" | "below" =
        roomAbove >= popH + POPOVER_MARGIN || roomAbove > roomBelow ? "above" : "below";
      const top =
        placement === "above"
          ? Math.max(8, rect.top - popH - POPOVER_MARGIN)
          : Math.min(vh - popH - 8, rect.bottom + POPOVER_MARGIN);
      // Right-align with the trigger; clamp inside the viewport.
      const rightEdge = rect.right;
      const left = Math.min(vw - popW - 8, Math.max(8, rightEdge - popW));
      setCoords({ top, left, placement });
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, isMobile]);

  // Close popover on outside click / Esc.
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const t = e.target as Node;
      if (
        popoverRef.current?.contains(t) ||
        triggerRef.current?.contains(t)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function pick(next: DownloadMode) {
    setMode(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
    setOpen(false);
    setBusy(true);
    try {
      const opts: DownloadOptions | undefined =
        next === "pdf"
          ? { includeEstimate: !!estimateAvailable && includeEstimate, country }
          : undefined;
      await onDownload(next, opts);
    } finally {
      setBusy(false);
    }
  }

  const triggerCls =
    size === "md"
      ? "inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
      : "inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50";
  const iconCls = size === "md" ? "size-4" : "size-3.5";

  const items = (
    <>
      <MenuItem
        icon={<ImageIcon className="size-4" aria-hidden />}
        title="Image (after only)"
        description="JPG of the result"
        active={mode === "image"}
        onClick={() => pick("image")}
      />
      <MenuItem
        icon={<FileText className="size-4" aria-hidden />}
        title="PDF (before & after)"
        description={
          estimateAvailable && includeEstimate
            ? "A4 landscape + cost estimate page"
            : "A4 landscape, side-by-side"
        }
        active={mode === "pdf"}
        onClick={() => pick("pdf")}
      />
      {estimateAvailable && (
        <div className="border-t border-border px-4 py-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={includeEstimate}
              onChange={(e) => toggleEstimate(e.target.checked)}
              className="size-4 accent-[var(--brand)]"
            />
            Include cost estimate
          </label>
          {includeEstimate && (
            <div className="mt-2 flex items-center gap-2 pl-[26px] text-xs text-muted-foreground">
              Region
              <select
                value={country}
                onChange={(e) => pickCountry(e.target.value as "US" | "CA")}
                className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="US">US (USD)</option>
                <option value="CA">CA (CAD)</option>
              </select>
            </div>
          )}
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Adds a second page with materials + labor ranges.
          </p>
        </div>
      )}
    </>
  );

  return (
    <div className={cn("inline-flex", size === "sm" && "flex-1")}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || busy}
        aria-haspopup="menu"
        aria-expanded={open}
        className={triggerCls}
      >
        {busy ? (
          <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden />
        ) : (
          <Download className={iconCls} aria-hidden />
        )}
        Download
        <ChevronUp
          className={cn(iconCls, "ml-0.5 transition-transform", !open && "rotate-180")}
          aria-hidden
        />
      </button>

      {/* Desktop popover — portal'd to body so ancestor overflow can't clip it */}
      {open && mounted && !isMobile &&
        createPortal(
          <div
            ref={popoverRef}
            role="menu"
            style={{
              position: "fixed",
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              visibility: coords ? "visible" : "hidden",
            }}
            className="z-50 w-60 overflow-hidden rounded-lg border border-border bg-card shadow-lg"
          >
            {items}
          </div>,
          document.body,
        )}

      {/* Mobile bottom sheet — also portal'd so it always covers the viewport */}
      {open && mounted && isMobile &&
        createPortal(
          <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
            <div
              className="absolute inset-0 bg-background/70 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-x-0 bottom-0 overflow-hidden rounded-t-2xl border-t border-border bg-card shadow-2xl">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <p className="text-sm font-semibold">Download as</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              {items}
              <div className="h-3" />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function MenuItem({
  icon,
  title,
  description,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-muted",
        active && "bg-muted/60",
      )}
    >
      <span className={cn("mt-0.5 shrink-0", active ? "text-brand" : "text-muted-foreground")}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("text-sm font-medium", active && "text-brand")}>{title}</span>
        <span className="text-[11px] text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}
