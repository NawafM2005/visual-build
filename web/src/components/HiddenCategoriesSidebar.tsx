"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, X } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import type { CustomCategory } from "@/lib/db/queries";
import { cn } from "@/lib/utils";

// Collapsible right-side panel for the /categories page that lists everything
// the business has currently hidden (built-in + custom). On desktop (lg+) it's
// a sticky rail; on mobile it collapses to a floating action button that opens
// a bottom-sheet drawer so it doesn't steal screen width.
type Props = {
  hiddenBuiltinIds: Set<string>;
  hiddenCustomCategories: CustomCategory[];
  onUnhideBuiltin: (id: string) => void;
  onUnhideCustom: (id: string) => void;
};

export default function HiddenCategoriesSidebar({
  hiddenBuiltinIds,
  hiddenCustomCategories,
  onUnhideBuiltin,
  onUnhideCustom,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const hiddenBuiltins = CATEGORIES.filter((c) => hiddenBuiltinIds.has(c.id));
  const totalHidden = hiddenBuiltins.length + hiddenCustomCategories.length;

  const list = (
    <>
      {totalHidden === 0 ? (
        <p className="px-1 text-center text-xs text-muted-foreground">
          Nothing hidden yet. Hide a category from the list to park it here.
        </p>
      ) : (
        <ul className="space-y-2">
          {hiddenBuiltins.map((c) => (
            <li
              key={`b-${c.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-2"
            >
              <span className="truncate text-sm font-medium text-foreground">
                {c.label}
              </span>
              <button
                type="button"
                onClick={() => onUnhideBuiltin(c.id)}
                aria-label={`Show ${c.label}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand px-2 py-1 text-[11px] font-semibold text-brand-foreground hover:opacity-90"
              >
                <Eye className="size-3" aria-hidden />
                Show
              </button>
            </li>
          ))}
          {hiddenCustomCategories.map((c) => (
            <li
              key={`c-${c.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-2"
            >
              <span className="truncate text-sm font-medium text-foreground">
                {c.label}
              </span>
              <button
                type="button"
                onClick={() => onUnhideCustom(c.id)}
                aria-label={`Show ${c.label}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand px-2 py-1 text-[11px] font-semibold text-brand-foreground hover:opacity-90"
              >
                <Eye className="size-3" aria-hidden />
                Show
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <>
      {/* ── Desktop rail (lg+) ───────────────────────────────────────────── */}
      <aside
        aria-label="Hidden categories"
        className={cn(
          "sticky top-0 hidden shrink-0 flex-col self-start border-l border-border bg-card transition-[width] duration-200 lg:flex",
          "h-[100dvh]",
          expanded ? "w-72" : "w-20",
        )}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse hidden categories" : "Expand hidden categories"}
          className={cn(
            "flex w-full shrink-0 items-center border-b border-border transition hover:bg-muted",
            expanded
              ? "justify-between gap-2 px-3 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
              : "flex-col gap-1.5 px-2 py-3 text-foreground",
          )}
        >
          {expanded ? (
            <>
              <span className="inline-flex items-center gap-2">
                <EyeOff className="size-3.5" aria-hidden />
                Hidden ({totalHidden})
              </span>
              <ChevronRight className="size-4" aria-hidden />
            </>
          ) : (
            <>
              <span className="relative inline-flex items-center justify-center">
                <EyeOff className="size-6" aria-hidden />
                {totalHidden > 0 && (
                  <span className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-brand-foreground">
                    {totalHidden}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-semibold leading-none">Hidden</span>
              <ChevronLeft className="size-4 text-muted-foreground" aria-hidden />
            </>
          )}
        </button>

        {expanded && (
          <div className="flex-1 overflow-y-auto px-3 py-3">{list}</div>
        )}
      </aside>

      {/* ── Mobile floating button (< lg) ────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label={`Hidden categories (${totalHidden})`}
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-lg transition hover:bg-muted md:bottom-4 lg:hidden"
      >
        <EyeOff className="size-4" aria-hidden />
        Hidden
        {totalHidden > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold leading-none text-brand-foreground">
            {totalHidden}
          </span>
        )}
      </button>

      {/* ── Mobile bottom-sheet drawer (< lg) ────────────────────────────── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-background/80 backdrop-blur-sm lg:hidden">
          <button
            type="button"
            aria-label="Close hidden categories"
            onClick={() => setMobileOpen(false)}
            className="flex-1 cursor-default"
          />
          <div
            role="dialog"
            aria-label="Hidden categories"
            className="max-h-[75dvh] overflow-hidden rounded-t-2xl border-t border-border bg-card shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <EyeOff className="size-4 text-muted-foreground" aria-hidden />
                Hidden ({totalHidden})
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="max-h-[60dvh] overflow-y-auto px-3 py-3">{list}</div>
          </div>
        </div>
      )}
    </>
  );
}
