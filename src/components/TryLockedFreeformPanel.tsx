"use client";

import Link from "next/link";
import { ArrowRight, Lock, Sparkles } from "lucide-react";

// Drop-in replacement for CustomPromptPanel on /try. DashboardConfigurator
// renders this in the option-grid slot when the visitor clicks the Custom tab.
// Same h-full shape so the surrounding flex layout doesn't shift.
export default function TryLockedFreeformPanel() {
  return (
    <div className="flex h-full w-full items-center justify-center px-2 py-4 sm:px-4">
      <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center">
        <div className="relative">
          <div className="flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Sparkles className="size-6" aria-hidden />
          </div>
          <span className="absolute -bottom-1 -right-1 inline-flex size-6 items-center justify-center rounded-full bg-card text-muted-foreground ring-1 ring-border">
            <Lock className="size-3" aria-hidden />
          </span>
        </div>
        <h3 className="text-base font-semibold text-foreground">
          Custom prompts are a paid feature
        </h3>
        <p className="text-sm text-muted-foreground">
          Describe any material — &ldquo;charcoal limestone with copper trim,&rdquo;
          &ldquo;reclaimed barn-wood siding&rdquo; — and we&rsquo;ll render it onto the
          house. Available on the paid plan.
        </p>
        <Link
          href="/contact"
          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
        >
          Get set up
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
