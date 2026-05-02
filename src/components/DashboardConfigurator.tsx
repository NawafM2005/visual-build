"use client";

import { Check } from "lucide-react";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";
import type { CustomOption } from "@/lib/db/queries";

type MergedOption = {
  id: string;
  label: string;
  isCustom: boolean;
  imageUrl: string; // absolute URL or /api/reference path
};

type Props = {
  selectedCategory: CategoryId;
  onCategoryChange: (id: CategoryId) => void;
  selectedOption: string | null;
  onOptionChange: (id: string) => void;
  hiddenCategoryIds?: string[];
  hiddenOptionKeys?: string[]; // "catId:optId"
  customOptions?: CustomOption[];
};

export default function DashboardConfigurator({
  selectedCategory,
  onCategoryChange,
  selectedOption,
  onOptionChange,
  hiddenCategoryIds = [],
  hiddenOptionKeys = [],
  customOptions = [],
}: Props) {
  const hiddenCatSet = new Set(hiddenCategoryIds);
  const hiddenOptSet = new Set(hiddenOptionKeys);

  const visibleCategories = CATEGORIES.filter((c) => !hiddenCatSet.has(c.id));

  const category = visibleCategories.find((c) => c.id === selectedCategory);

  // Merge built-in options (filtered) + custom options for this category
  const mergedOptions: MergedOption[] = [
    ...(category?.options ?? [])
      .filter((opt) => !hiddenOptSet.has(`${selectedCategory}:${opt.id}`))
      .map((opt) => ({
        id: opt.id,
        label: opt.label,
        isCustom: false,
        imageUrl: `/api/reference/${selectedCategory}/${opt.id}`,
      })),
    ...customOptions
      .filter((co) => co.categoryId === selectedCategory && co.isActive)
      .map((co) => ({
        id: co.id,
        label: co.label,
        isCustom: true,
        imageUrl: co.referenceImageUrl,
      })),
  ];

  return (
    <div className="flex flex-col md:h-full md:min-h-0">

      {/* ── Mobile: native select — no tab overflow ────────────────── */}
      <div className="mb-2 shrink-0 md:hidden">
        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value as CategoryId)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        >
          {visibleCategories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </div>

      {/* ── Desktop: scrollable tab strip ─────────────────────────── */}
      <div
        className="-mx-1 hidden shrink-0 items-center gap-1 overflow-x-auto px-1 pb-2 md:flex"
        role="tablist"
        aria-label="Categories"
      >
        {visibleCategories.map((c) => {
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
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Options area */}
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
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={opt.imageUrl}
                      alt={opt.label}
                      className="size-full object-cover"
                      loading="lazy"
                    />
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
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={opt.imageUrl}
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                    />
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
    </div>
  );
}
