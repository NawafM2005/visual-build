"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MIN_LEN = 8;
const MAX_LEN = 600;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);

type Props = {
  text: string;
  onTextChange: (v: string) => void;
  image: File | null;
  onImageChange: (f: File | null) => void;
  className?: string;
};

export default function CustomPromptPanel({
  text,
  onTextChange,
  image,
  onImageChange,
  className,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!image) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function handleFile(f: File | null) {
    setError(null);
    if (!f) {
      onImageChange(null);
      return;
    }
    if (!ALLOWED_MIMES.has(f.type)) {
      setError("Image must be JPEG or PNG.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("Image must be under 5 MB.");
      return;
    }
    onImageChange(f);
  }

  const trimmedLen = text.trim().length;

  return (
    <div className={cn("flex min-h-0 flex-col gap-2 md:gap-3", className)}>
      {/* Textarea — compact on mobile, larger on desktop */}
      <div className="shrink-0">
        <label htmlFor="custom-prompt-text" className="mb-1 block text-xs font-medium text-foreground">
          Describe the material or style
        </label>
        <textarea
          id="custom-prompt-text"
          value={text}
          onChange={(e) => onTextChange(e.target.value.slice(0, MAX_LEN))}
          placeholder="e.g. weathered cedar shake roof in warm brown with thick shadow lines"
          className="block w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand min-h-[88px] md:min-h-[140px]"
        />
        <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            {trimmedLen < MIN_LEN
              ? `At least ${MIN_LEN - trimmedLen} more character${MIN_LEN - trimmedLen === 1 ? "" : "s"}`
              : "Looks good."}
          </span>
          <span className="tabular-nums">
            {text.length} / {MAX_LEN}
          </span>
        </div>
      </div>

      {/* Reference image picker — compact button on mobile, large drop zone on desktop */}
      <div className="flex shrink-0 flex-col md:min-h-0 md:flex-1">
        {/* ── Mobile: single inline button + tiny thumbnail when filled ── */}
        <div className="flex items-center gap-2 md:hidden">
          {previewUrl ? (
            <>
              <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                <Image src={previewUrl} alt="Reference preview" fill unoptimized className="object-cover" />
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => handleFile(null)}
                aria-label="Remove reference image"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-brand hover:text-brand"
            >
              <ImagePlus className="size-3.5" aria-hidden />
              Add reference image <span className="font-normal opacity-70">(optional)</span>
            </button>
          )}
        </div>

        {/* ── Desktop: large drop zone that fills remaining height ── */}
        <div className="hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
          <p className="mb-1 text-xs font-medium text-foreground">
            Reference image <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          {previewUrl ? (
            <div className="relative min-h-[160px] flex-1 overflow-hidden rounded-xl border border-border bg-muted">
              <Image src={previewUrl} alt="Reference preview" fill unoptimized className="object-contain" />
              <button
                type="button"
                onClick={() => handleFile(null)}
                aria-label="Remove reference image"
                className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow hover:bg-background"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex min-h-[160px] flex-1 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card text-sm font-medium text-muted-foreground transition hover:border-brand hover:text-brand"
            >
              <ImagePlus className="size-7" aria-hidden />
              <span>Add reference image</span>
              <span className="text-[11px] font-normal text-muted-foreground/80">
                JPEG or PNG · max 5 MB
              </span>
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            handleFile(f);
            e.target.value = "";
          }}
        />
        {error && (
          <p className="mt-1 text-[11px] text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
