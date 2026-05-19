"use client";

import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { APP_STORE_STORAGE_KEYS, APP_STORE_URL } from "@/lib/appStore";
import { useIsMobile } from "@/lib/useIsMobile";
import AppStoreBadge from "@/components/AppStoreBadge";

export default function MobileAppPromoModal() {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isMobile !== true) return;

    try {
      const silenced =
        window.localStorage.getItem(APP_STORE_STORAGE_KEYS.promoSilenced) === "true";
      if (silenced) return;

      const shownThisSession =
        window.sessionStorage.getItem(APP_STORE_STORAGE_KEYS.promoShownThisSession) === "true";
      if (shownThisSession) return;

      window.sessionStorage.setItem(APP_STORE_STORAGE_KEYS.promoShownThisSession, "true");
    } catch {
      // Storage unavailable — show anyway, no persistence.
    }

    setOpen(true);
  }, [isMobile]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  function close() {
    setOpen(false);
  }

  function silence() {
    try {
      window.localStorage.setItem(APP_STORE_STORAGE_KEYS.promoSilenced, "true");
    } catch {
      // ignore
    }
    setOpen(false);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/70 backdrop-blur-sm p-4"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="appstore-promo-title"
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted"
          aria-label="Close"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Smartphone className="size-6" aria-hidden />
        </div>

        <h2 id="appstore-promo-title" className="text-lg font-semibold tracking-tight">
          VisualBuild is on the App Store
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Get the native iOS app for a faster, smoother experience on your phone —
          built for snapping photos and sharing visuals on the job.
        </p>

        <div className="mt-5 flex justify-center">
          <AppStoreBadge variant="badge" />
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener"
            onClick={close}
            className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
          >
            Open in App Store
          </a>
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Maybe later
          </button>
          <button
            type="button"
            onClick={silence}
            className="mt-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Don&apos;t show again
          </button>
        </div>
      </div>
    </div>
  );
}
