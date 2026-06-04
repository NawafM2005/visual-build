"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  originalUrl: string;
  generatedUrl: string | null;
  className?: string;
  onClickBefore?: () => void;
  onClickAfter?: () => void;
};

function FadingImage({
  src,
  alt,
  className,
  fit = "cover",
}: {
  src: string;
  alt: string;
  className?: string;
  fit?: "cover" | "contain";
}) {
  // Track which src we've considered "loaded" so the shimmer/opacity reset
  // automatically when src changes — and the ref callback below catches
  // data: / blob: URLs whose load event fires before React can attach onLoad.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const isLoaded = loadedSrc === src;
  // next/image only optimizes http(s) URLs. For data:/blob: previews we must
  // bypass optimization — and we must also keep the ref-callback fallback
  // because their load events fire before React can attach onLoad.
  const isInline = src.startsWith("data:") || src.startsWith("blob:");

  return (
    <>
      {!isLoaded && (
        <div className="absolute inset-0 animate-pulse bg-muted" />
      )}
      <Image
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0) setLoadedSrc(src);
        }}
        src={src}
        alt={alt}
        fill
        unoptimized={isInline}
        priority
        sizes="(max-width: 1024px) 100vw, 65vw"
        onLoad={() => setLoadedSrc(src)}
        className={cn(
          "transition-opacity duration-300",
          fit === "contain" ? "object-contain" : "object-cover",
          isLoaded ? "opacity-100" : "opacity-0",
          className,
        )}
      />
    </>
  );
}

export default function HouseViewer({
  originalUrl,
  generatedUrl,
  className,
  onClickBefore,
  onClickAfter,
}: Props) {
  if (generatedUrl) {
    return (
      <div className={cn("flex h-full w-full gap-2", className)}>
        <button
          type="button"
          onClick={onClickBefore}
          className="group relative flex-1 cursor-pointer overflow-hidden rounded-xl bg-muted"
          aria-label="View original photo fullscreen"
        >
          <FadingImage src={originalUrl} alt="Before" />
          <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow">
            Before
          </span>
        </button>
        <button
          type="button"
          onClick={onClickAfter}
          className="group relative flex-1 cursor-pointer overflow-hidden rounded-xl bg-muted"
          aria-label="View generated photo fullscreen"
        >
          <FadingImage src={generatedUrl} alt="After" />
          <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow">
            After
          </span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClickBefore}
      className={cn(
        "relative h-full w-full cursor-pointer overflow-hidden rounded-2xl bg-muted",
        className,
      )}
      aria-label="View photo fullscreen"
    >
      <FadingImage src={originalUrl} alt="Uploaded house" fit="contain" />
    </button>
  );
}
