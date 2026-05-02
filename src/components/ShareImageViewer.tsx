"use client";

import { useState } from "react";
import { X } from "lucide-react";

type Props = {
  originalUrl: string;
  outputUrl: string;
};

export default function ShareImageViewer({ originalUrl, outputUrl }: Props) {
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <figure className="overflow-hidden rounded-2xl border border-border">
          <button
            type="button"
            onClick={() => setOverlay({ url: originalUrl, label: "Before" })}
            className="block w-full cursor-zoom-in"
            aria-label="Enlarge before photo"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={originalUrl} alt="Before" className="w-full object-cover" />
          </button>
          <figcaption className="border-t border-border px-4 py-2 text-xs font-medium text-muted-foreground">
            Before
          </figcaption>
        </figure>
        <figure className="overflow-hidden rounded-2xl border border-border">
          <button
            type="button"
            onClick={() => setOverlay({ url: outputUrl, label: "After" })}
            className="block w-full cursor-zoom-in"
            aria-label="Enlarge after photo"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={outputUrl} alt="After" className="w-full object-cover" />
          </button>
          <figcaption className="border-t border-border px-4 py-2 text-xs font-medium text-muted-foreground">
            After
          </figcaption>
        </figure>
      </div>

      {overlay && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">{overlay.label}</p>
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOverlay(null)}
            className="min-h-0 w-full flex-1 cursor-zoom-out p-4"
            aria-label="Close fullscreen"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={overlay.url}
              alt={overlay.label}
              className="h-full w-full object-contain"
            />
          </button>
        </div>
      )}
    </>
  );
}
