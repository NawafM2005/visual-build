"use client";

import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { APP_STORE_STORAGE_KEYS, APP_STORE_URL } from "@/lib/appStore";

export default function AppStoreBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed =
        window.localStorage.getItem(APP_STORE_STORAGE_KEYS.bannerDismissed) === "true";
      if (!dismissed) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(APP_STORE_STORAGE_KEYS.bannerDismissed, "true");
    } catch {
      // localStorage may be unavailable (private mode); banner stays hidden for this view either way.
    }
  }

  if (!visible) return null;

  return (
    <div className="relative z-40 bg-brand text-brand-foreground">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm lg:px-8">
        <span
          aria-hidden
          className="hidden shrink-0 rounded-full bg-brand-foreground/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-block"
        >
          New
        </span>
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener"
          className="flex min-w-0 flex-1 items-center gap-1.5 font-medium hover:underline"
        >
          <span className="truncate">
            VisualBuild is now on the App Store — download for iOS
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </a>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 rounded-md p-1 transition hover:bg-brand-foreground/15"
          aria-label="Dismiss App Store banner"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
