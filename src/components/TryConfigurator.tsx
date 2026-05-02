"use client";

import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";

export const TRY_ENABLED: Set<CategoryId> = new Set(["roof", "driveway"]);

type Props = {
  selectedCategory: CategoryId;
  onCategoryChange: (id: CategoryId) => void;
  selectedOption: string | null;
  onOptionChange: (id: string) => void;
};

export default function TryConfigurator({
  selectedCategory,
  onCategoryChange,
  selectedOption,
  onOptionChange,
}: Props) {
  const isLocked = !TRY_ENABLED.has(selectedCategory);
  const category = CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <div className="flex flex-col gap-3">
      {/* Tab strip — all 5 tabs clickable, fade-right indicates scroll */}
      <div className="relative">
      <div
        className="-mx-1 flex items-center gap-0.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Categories"
      >
        {CATEGORIES.map((c) => {
          const enabled = TRY_ENABLED.has(c.id as CategoryId);
          const active = c.id === selectedCategory;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onCategoryChange(c.id as CategoryId)}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition",
                active
                  ? enabled
                    ? "border-brand text-foreground"
                    : "border-muted-foreground/40 text-muted-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {!enabled && <Lock className="size-3 shrink-0 opacity-60" aria-hidden />}
              {c.label}
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent" />
      </div>

      {/* Locked banner */}
      {isLocked && (
        <div className="rounded-lg border border-border bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
          <Lock className="mr-1.5 inline size-3.5 align-middle" aria-hidden />
          This category is locked.{" "}
          <Link
            href="/contact"
            className="font-medium text-foreground underline-offset-2 hover:underline"
          >
            Get set up to unlock all 5 →
          </Link>
        </div>
      )}

      {/* Options — mobile: horizontal scroll row; desktop: 3-col grid */}
      <div className={cn(isLocked && "pointer-events-none select-none")}>

        {/* Mobile scroll row */}
        <div className="relative md:hidden">
          <ul className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {category?.options.map((opt) => {
              const selected = !isLocked && opt.id === selectedOption;
              return (
                <li key={opt.id} className="shrink-0" style={{ width: "calc((100% - 16px) / 3)" }}>
                  <button
                    type="button"
                    onClick={() => !isLocked && onOptionChange(opt.id)}
                    disabled={isLocked}
                    className={cn(
                      "relative flex w-full flex-col overflow-hidden rounded-xl text-left transition",
                      isLocked
                        ? "cursor-not-allowed opacity-40 ring-1 ring-border"
                        : "cursor-pointer ring-1 ring-border hover:ring-foreground/20",
                      selected && "ring-2 ring-brand",
                    )}
                    aria-pressed={selected}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/reference/${selectedCategory}/${opt.id}`}
                        alt=""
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
                    </div>
                  </button>
                </li>
              );
            })}
            {/* Locked custom option */}
            <li className="shrink-0" style={{ width: "calc((100% - 16px) / 3)" }}>
              <div className="relative flex w-full flex-col overflow-hidden rounded-xl ring-1 ring-border ring-dashed opacity-50 cursor-not-allowed">
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-1 bg-muted/50">
                  <Lock className="size-4 text-muted-foreground" aria-hidden />
                  <p className="px-1 text-center text-[9px] leading-tight text-muted-foreground">Set up to access</p>
                </div>
                <div className="bg-card px-1.5 py-1">
                  <p className="truncate text-[11px] font-medium leading-tight text-muted-foreground">Custom</p>
                </div>
              </div>
            </li>
          </ul>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent" />
        </div>

        {/* Desktop 3-col grid */}
        <ul className="hidden grid-cols-4 gap-2 md:grid">
          {category?.options.map((opt) => {
            const selected = !isLocked && opt.id === selectedOption;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => !isLocked && onOptionChange(opt.id)}
                  disabled={isLocked}
                  className={cn(
                    "group relative flex w-full flex-col overflow-hidden rounded-xl bg-card text-left transition",
                    isLocked
                      ? "cursor-not-allowed opacity-40"
                      : "cursor-pointer ring-1 ring-border hover:ring-foreground/25",
                    selected && "ring-2 ring-brand",
                  )}
                  aria-pressed={selected}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/reference/${selectedCategory}/${opt.id}`}
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                    />
                    {selected && (
                      <span className="absolute right-1.5 top-1.5 inline-flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow">
                        <Check className="size-3" aria-hidden />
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
          {/* Locked custom option */}
          <li>
            <div className="flex w-full flex-col overflow-hidden rounded-xl ring-1 ring-dashed ring-border opacity-50 cursor-not-allowed">
              <div className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 bg-muted/50">
                <Lock className="size-4 text-muted-foreground" aria-hidden />
                <p className="px-2 text-center text-[10px] leading-tight text-muted-foreground">Set up to access</p>
              </div>
              <div className="px-2 py-2">
                <p className="truncate text-xs font-medium leading-tight text-muted-foreground">Custom</p>
              </div>
            </div>
          </li>
        </ul>

      </div>
    </div>
  );
}
