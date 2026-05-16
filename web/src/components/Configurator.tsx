"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";

type Props = {
  selectedCategory: CategoryId;
  onCategoryChange: (id: CategoryId) => void;
  selectedOption: string | null;
  onOptionChange: (id: string) => void;
  categoryIds?: CategoryId[];
  layout?: "list" | "grid";
};

export default function Configurator({
  selectedCategory,
  onCategoryChange,
  selectedOption,
  onOptionChange,
  categoryIds,
  layout = "list",
}: Props) {
  const visibleCategories = categoryIds
    ? CATEGORIES.filter((c) => categoryIds.includes(c.id))
    : CATEGORIES;
  const category = visibleCategories.find((c) => c.id === selectedCategory);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted/40 p-1">
        {visibleCategories.map((c) => {
          const active = c.id === selectedCategory;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onCategoryChange(c.id)}
              className={cn(
                "flex-1 min-h-[44px] cursor-pointer touch-manipulation rounded-full px-4 py-3 text-sm font-medium transition",
                active
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {layout === "grid" ? (
          <ul className="grid grid-cols-5 gap-2">
            {category?.options.map((opt) => {
              const selected = opt.id === selectedOption;
              return (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => onOptionChange(opt.id)}
                    className={cn(
                      "group relative w-full cursor-pointer touch-manipulation overflow-hidden rounded-lg transition",
                      "ring-1 ring-border hover:ring-foreground/40",
                      selected && "ring-2 ring-brand shadow-md",
                    )}
                    aria-pressed={selected}
                  >
                    <Image
                      src={`/api/reference/${selectedCategory}/${opt.id}`}
                      alt={opt.label}
                      width={320}
                      height={320}
                      unoptimized
                      className="aspect-square w-full object-cover"
                    />
                    {selected && (
                      <div className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-brand">
                        <Check className="size-2.5 text-brand-foreground" aria-hidden />
                      </div>
                    )}
                    <div className="bg-card px-1 py-1.5 text-center text-[11px] font-medium leading-tight">
                      {opt.label}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="flex flex-col gap-2">
            {category?.options.map((opt) => {
              const selected = opt.id === selectedOption;
              return (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => onOptionChange(opt.id)}
                    className={cn(
                      "group flex w-full cursor-pointer touch-manipulation items-center gap-4 rounded-xl bg-card p-3 text-left transition",
                      "ring-1 ring-border hover:ring-foreground/40",
                      selected && "ring-2 ring-foreground shadow-md",
                    )}
                    aria-pressed={selected}
                  >
                    <Image
                      src={`/api/reference/${selectedCategory}/${opt.id}`}
                      alt={opt.label}
                      width={96}
                      height={96}
                      unoptimized
                      className="size-24 shrink-0 rounded-lg object-cover"
                    />
                    <span className="flex-1 text-base font-medium leading-tight">
                      {opt.label}
                    </span>
                    {selected && (
                      <Check className="size-5 shrink-0 text-foreground" aria-hidden />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
