"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import AppStoreBadge from "@/components/AppStoreBadge";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/try", label: "Try Free" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export default function SiteNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 lg:px-8">
        <Link
          href="/"
          className="flex items-center"
          onClick={() => setOpen(false)}
          aria-label="VisualBuild — home"
        >
          <Image src="/logo.png" alt="VisualBuild" width={358} height={279} className="h-15 w-auto sm:h-16" />
        </Link>

        <div className="hidden items-center gap-5 md:flex lg:gap-7">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-muted-foreground transition hover:text-brand"
            >
              {l.label}
            </Link>
          ))}
          <AppStoreBadge variant="compact" />
          <Link
            href="/dashboard"
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
          >
            Open dashboard
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="-mr-2 inline-flex min-h-[44px] min-w-[44px] cursor-pointer touch-manipulation items-center justify-center rounded-md md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? (
            <X className="size-5" aria-hidden />
          ) : (
            <Menu className="size-5" aria-hidden />
          )}
        </button>
      </nav>

      <div
        aria-hidden={!open}
        className={cn(
          "absolute inset-x-0 top-full origin-top border-t border-border bg-background shadow-md transition duration-200 ease-out md:hidden",
          open
            ? "translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-1 opacity-0",
        )}
      >
        <div className="flex flex-col gap-1 px-4 py-3">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              tabIndex={open ? 0 : -1}
              className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            tabIndex={open ? 0 : -1}
            className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
          >
            Open dashboard
          </Link>
          <div className="mt-3 flex flex-col items-center gap-2 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground">Now on iOS</p>
            <AppStoreBadge variant="badge" />
          </div>
        </div>
      </div>
    </header>
  );
}
