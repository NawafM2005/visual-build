"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";
import type { CustomOption, CustomCategory } from "@/lib/db/queries";

// Synthetic top-level category id used when the user picks the freeform
// "Custom" tab. Not stored in the DB; the dashboard intercepts it and renders
// the freeform prompt panel instead of the option grid.
export const CUSTOM_PROMPT_CATEGORY_ID = "__custom__";

type MergedOption = {
  id: string;
  label: string;
  isCustom: boolean;
  imageUrl: string;
};

type CategoryTab = {
  id: string;
  label: string;
  kind: "builtin" | "custom-saved" | "freeform";
};

type Props = {
  selectedCategory: string;
  onCategoryChange: (id: string) => void;
  selectedOption: string | null;
  onOptionChange: (id: string) => void;
  hiddenCategoryIds?: string[];
  hiddenOptionKeys?: string[]; // "catId:optId"
  customOptions?: CustomOption[];
  customCategories?: CustomCategory[];
  // Rendered in the main options area when the freeform "Custom" tab is active.
  freeformSlot?: ReactNode;
};

export default function DashboardConfigurator({
  selectedCategory,
  onCategoryChange,
  selectedOption,
  onOptionChange,
  hiddenCategoryIds = [],
  hiddenOptionKeys = [],
  customOptions = [],
  customCategories = [],
  freeformSlot,
}: Props) {
  const hiddenCatSet = new Set(hiddenCategoryIds);
  const hiddenOptSet = new Set(hiddenOptionKeys);

  const builtInTabs: CategoryTab[] = CATEGORIES
    .filter((c) => !hiddenCatSet.has(c.id))
    .map((c) => ({ id: c.id, label: c.label, kind: "builtin" }));

  const customSavedTabs: CategoryTab[] = customCategories
    .filter((c) => c.isActive)
    .map((c) => ({ id: c.id, label: c.label, kind: "custom-saved" }));

  const freeformTab: CategoryTab = {
    id: CUSTOM_PROMPT_CATEGORY_ID,
    label: "Custom",
    kind: "freeform",
  };

  const visibleTabs: CategoryTab[] = [...builtInTabs, ...customSavedTabs, freeformTab];

  const isFreeformSelected = selectedCategory === CUSTOM_PROMPT_CATEGORY_ID;
  const isCustomSavedSelected =
    !isFreeformSelected && customCategories.some((c) => c.id === selectedCategory);
  const builtInCategory =
    isFreeformSelected || isCustomSavedSelected
      ? null
      : CATEGORIES.find((c) => c.id === selectedCategory);

  // Build the option list for the active tab. For the freeform tab the grid
  // is empty — DashboardClient renders the freeform UI in that area instead.
  const builtInOpts: MergedOption[] = builtInCategory
    ? builtInCategory.options
        .filter((opt) => !hiddenOptSet.has(`${builtInCategory.id}:${opt.id}`))
        .map((opt) => ({
          id: opt.id,
          label: opt.label,
          isCustom: false,
          imageUrl: `/api/reference/${builtInCategory.id}/${opt.id}`,
        }))
    : [];

  const matchingCustomOpts: MergedOption[] = isFreeformSelected
    ? []
    : customOptions
        .filter((co) => {
          if (!co.isActive) return false;
          if (isCustomSavedSelected) return co.customCategoryId === selectedCategory;
          return co.categoryId === selectedCategory;
        })
        .map((co) => ({
          id: co.id,
          label: co.label,
          isCustom: true,
          imageUrl: co.referenceImageUrl,
        }));

  const mergedOptions: MergedOption[] = [...builtInOpts, ...matchingCustomOpts];

  // ── Tab strip scroll affordances ────────────────────────────────────────
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    function update() {
      if (!el) return;
      setCanScrollLeft(el.scrollLeft > 1);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [visibleTabs.length]);

  function scrollByAmount(dir: -1 | 1) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: "smooth" });
  }

  // Translate vertical wheel scroll into horizontal (so a normal mouse wheel
  // works on this strip).
  function onStripWheel(e: React.WheelEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (el.scrollWidth <= el.clientWidth) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  }

  return (
    <div className="flex flex-col md:h-full md:min-h-0">

      {/* ── Mobile: native select — no tab overflow ────────────────── */}
      <div className="mb-2 shrink-0 md:hidden">
        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        >
          {visibleTabs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.kind === "freeform" ? "✨ Custom" : c.label}
            </option>
          ))}
        </select>
      </div>

      {/* ── Desktop: scrollable tab strip with pinned freeform tab ──── */}
      <div className="hidden min-w-0 shrink-0 items-center gap-2 pb-2 md:flex">
        {/* Scrollable strip — built-in + saved custom categories */}
        <div className="relative flex min-w-0 flex-1 items-center">
          {/* Left scroll arrow — appears only when there's room to scroll left */}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label="Scroll categories left"
              className="absolute left-0 top-1/2 z-10 -translate-y-1/2 inline-flex size-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
          )}

          <div
            ref={scrollRef}
            onWheel={onStripWheel}
            className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Categories"
          >
            {visibleTabs
              .filter((c) => c.kind !== "freeform")
              .map((c) => {
                const active = c.id === selectedCategory;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onCategoryChange(c.id)}
                    className={cn(
                      "shrink-0 cursor-pointer touch-manipulation whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition",
                      active
                        ? "border-brand text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                      c.kind === "custom-saved" && (active ? "" : "text-brand/80 hover:text-brand"),
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {c.kind === "custom-saved" && (
                        <span
                          className="inline-block size-1.5 rounded-full bg-brand"
                          aria-label="custom category"
                        />
                      )}
                      {c.label}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Left-edge fade */}
          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-card to-transparent" />
          )}
          {/* Right-edge fade + arrow — only when there's more content to the right */}
          {canScrollRight && (
            <>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent" />
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                aria-label="Scroll categories right"
                className="absolute right-0 top-1/2 z-10 -translate-y-1/2 inline-flex size-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground"
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </>
          )}
        </div>

        {/* Pinned freeform "Custom" tab — sits OUTSIDE the scroll container */}
        {(() => {
          const active = selectedCategory === CUSTOM_PROMPT_CATEGORY_ID;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onCategoryChange(CUSTOM_PROMPT_CATEGORY_ID)}
              className={cn(
                "inline-flex shrink-0 cursor-pointer touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition",
                active
                  ? "bg-brand text-brand-foreground shadow-sm"
                  : "border border-brand/40 text-brand hover:bg-brand/10",
              )}
            >
              <Sparkles className="size-3.5" aria-hidden />
              Custom
            </button>
          );
        })()}
      </div>

      {/* Options area — when freeform is active, render the slot DashboardClient
          provides (the prompt textbox + reference image picker) so it fills the
          full available height. */}
      {isFreeformSelected ? (
        <div className="flex shrink-0 flex-col overflow-hidden pt-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
          {freeformSlot}
        </div>
      ) : mergedOptions.length === 0 ? (
        <div className="flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-card/50 px-4 py-10 text-center md:min-h-0 md:flex-1">
          <p className="text-sm font-medium text-foreground">No options yet</p>
          <p className="text-xs text-muted-foreground">
            {isCustomSavedSelected
              ? "Add custom options for this category in the Categories tab."
              : "All options are hidden. Re-enable some in the Categories tab."}
          </p>
        </div>
      ) : (
        <div className="shrink-0 overflow-hidden md:min-h-0 md:flex-1 md:overflow-y-auto">

          {/* ── Mobile: horizontal scroll row with fade-right scroll indicator ── */}
          <div className="relative md:hidden">
          <ul className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {mergedOptions.map((opt) => {
              const selected = opt.id === selectedOption;
              return (
                <li key={opt.id} className="shrink-0" style={{ width: "calc((100% - 16px) / 3)" }}>
                  <button
                    type="button"
                    onClick={() => onOptionChange(opt.id)}
                    aria-pressed={selected}
                    className={cn(
                      "relative flex w-full touch-manipulation flex-col overflow-hidden rounded-xl text-left transition",
                      "ring-1 ring-border",
                      selected ? "ring-2 ring-brand" : "hover:ring-foreground/20",
                    )}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-muted">
                      <Image src={opt.imageUrl} alt={opt.label} fill unoptimized className="object-cover" />
                      {selected && (
                        <span className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-brand text-brand-foreground shadow">
                          <Check className="size-2.5" aria-hidden />
                        </span>
                      )}
                    </div>
                    <div className="bg-card px-1.5 py-1">
                      <p className="truncate text-[11px] font-medium leading-tight">{opt.label}</p>
                      {opt.isCustom && (
                        <span className="text-[9px] font-semibold uppercase tracking-wide text-brand">
                          Custom
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent" />
          </div>

          {/* ── Desktop: 3-col thumbnail grid ─────────────────────────── */}
          <ul className="hidden grid-cols-3 gap-2 pt-1 md:grid">
            {mergedOptions.map((opt) => {
              const selected = opt.id === selectedOption;
              return (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => onOptionChange(opt.id)}
                    className={cn(
                      "group relative flex w-full cursor-pointer touch-manipulation flex-col overflow-hidden rounded-xl bg-card text-left transition",
                      "ring-1 ring-border hover:ring-foreground/25",
                      selected && "ring-2 ring-brand",
                    )}
                    aria-pressed={selected}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-muted">
                      <Image src={opt.imageUrl} alt={opt.label} fill unoptimized className="object-cover" />
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 inline-flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow">
                          <Check className="size-3" aria-hidden />
                        </span>
                      )}
                      {opt.isCustom && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand-foreground shadow">
                          Custom
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-2">
                      <p className="truncate text-xs font-medium leading-tight">{opt.label}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

        </div>
      )}
    </div>
  );
}

// CategoryId import only kept so ID-based callers can still type their values.
export type { CategoryId };
