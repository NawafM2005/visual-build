"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";

type Props = {
  selectedCategory: CategoryId;
  onCategoryChange: (id: CategoryId) => void;
  selectedOption: string | null;
  onOptionChange: (id: string) => void;
};

const LOCKED_PROMPT_ID = "__locked_custom_prompt__";

function lockToast(label: string) {
  toast.message(`${label} is a paid feature`, {
    description: "Reach out and we'll set you up with the full dashboard.",
    action: {
      label: "Get set up",
      onClick: () => {
        window.location.href = "/contact";
      },
    },
    duration: 6000,
  });
}

export default function TryDashboardConfigurator({
  selectedCategory,
  onCategoryChange,
  selectedOption,
  onOptionChange,
}: Props) {
  const category = CATEGORIES.find((c) => c.id === selectedCategory) ?? CATEGORIES[0];

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Locked feature chips */}
      <div className="flex flex-wrap items-center gap-2">
        <LockedChip label="Custom options" onClick={() => lockToast("Custom options")} />
        <LockedChip label="Custom categories" onClick={() => lockToast("Custom categories")} />
      </div>

      {/* Category tabs — 5 built-in enabled, Custom prompt locked */}
      <div
        role="tablist"
        aria-label="Categories"
        className="-mx-1 flex flex-wrap gap-1 overflow-x-auto"
      >
        {CATEGORIES.map((c) => {
          const active = c.id === selectedCategory;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onCategoryChange(c.id)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition",
                active
                  ? "bg-brand text-brand-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => lockToast("Custom prompt")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground/80 ring-1 ring-dashed ring-border transition hover:bg-muted/50"
        >
          <Lock className="size-3" aria-hidden />
          Custom prompt
        </button>
      </div>

      {/* Option grid */}
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Pick a material
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {category.options.map((opt) => {
            const active = opt.id === selectedOption;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onOptionChange(opt.id)}
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-xl border bg-card text-left transition",
                  active
                    ? "border-brand ring-2 ring-brand"
                    : "border-border hover:border-muted-foreground/40 hover:shadow-sm",
                )}
                aria-pressed={active}
                aria-label={opt.label}
              >
                <Image
                  src={`/api/reference/${category.id}/${opt.id}`}
                  alt={opt.label}
                  fill
                  sizes="(max-width: 640px) 50vw, 200px"
                  className="object-cover transition group-hover:opacity-95"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5 text-[11px] font-medium text-white sm:text-xs">
                  {opt.label}
                </span>
                {active && (
                  <span className="absolute right-2 top-2 inline-flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow">
                    <Check className="size-3" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}

          {/* Locked custom-prompt card inside the grid */}
          <button
            type="button"
            onClick={() => lockToast("Custom prompt")}
            className="group relative aspect-square overflow-hidden rounded-xl border border-dashed border-border bg-muted/30 text-center transition hover:bg-muted/50"
            aria-label="Custom prompt — locked"
            data-option-id={LOCKED_PROMPT_ID}
          >
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3">
              <Lock className="size-5 text-muted-foreground" aria-hidden />
              <span className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                Custom prompt
              </span>
              <span className="text-[10px] text-muted-foreground/70">
                Paid only
              </span>
            </div>
          </button>
        </div>
      </div>

      <div className="mt-auto rounded-xl border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
        Want all categories, custom prompts, and your own material library?{" "}
        <Link
          href="/contact"
          className="font-medium text-brand underline-offset-4 hover:underline"
        >
          Get set up →
        </Link>
      </div>
    </div>
  );
}

function LockedChip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border bg-muted/30 px-3 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted/50"
    >
      <Lock className="size-3" aria-hidden />
      {label}
    </button>
  );
}
