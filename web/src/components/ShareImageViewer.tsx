"use client";

import Image from "next/image";
import { useState } from "react";
import { X } from "lucide-react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { useIsTouchDevice } from "@/lib/use-is-touch";

type Props = {
  originalUrl: string;
  outputUrl: string;
};

export default function ShareImageViewer({ originalUrl, outputUrl }: Props) {
  const [overlay, setOverlay] = useState<{ url: string; label: string } | null>(null);
  const isTouchDevice = useIsTouchDevice();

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
            <Image src={originalUrl} alt="Before" width={1200} height={800} sizes="(max-width: 640px) 100vw, 50vw" className="w-full object-cover" />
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
            <Image src={outputUrl} alt="After" width={1200} height={800} sizes="(max-width: 640px) 100vw, 50vw" className="w-full object-cover" />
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
          {isTouchDevice ? (
            <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-background">
              <TransformWrapper
                doubleClick={{ mode: "toggle" }}
                wheel={{ disabled: true }}
                minScale={1}
                maxScale={5}
              >
                <TransformComponent
                  wrapperClass="!h-full !w-full"
                  contentClass="!h-full !w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={overlay.url}
                    alt={overlay.label}
                    className="h-full w-full object-contain"
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOverlay(null)}
              className="relative min-h-0 w-full flex-1 cursor-zoom-out p-4"
              aria-label="Close fullscreen"
            >
              <Image src={overlay.url} alt={overlay.label} fill sizes="100vw" className="object-contain" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
