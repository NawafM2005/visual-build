"use client";

import { Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  onClick: () => void;
  disabled: boolean;
  isGenerating: boolean;
  className?: string;
};

export default function GenerateButton({
  onClick,
  disabled,
  isGenerating,
  className,
}: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isGenerating}
      className={cn(
        "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-foreground transition",
        "hover:opacity-90 active:opacity-80",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      {isGenerating ? (
        <>
          <Loader2 className="size-5 animate-spin" aria-hidden />
          Generating…
        </>
      ) : (
        <>
          <Sparkles className="size-5" aria-hidden />
          Generate
        </>
      )}
    </button>
  );
}
