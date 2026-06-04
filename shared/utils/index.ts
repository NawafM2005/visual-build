import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Progressive copy for the Gemini busy overlay. Drives the staged
// messaging in DashboardClient (generation), CleanupModal (cleanup),
// and TryDashboardClient (both). The thresholds match the per-attempt
// timeout in web/src/lib/gemini.ts: primary aborts at 45s, backup runs
// until completion.
export function loadingCopy(
  action: "Generating" | "Cleaning up" | "Enhancing",
  elapsed: number,
): { headline: string; sub: string } {
  if (elapsed < 25) {
    return {
      headline: `${action}…`,
      sub: "Usually ready in 20–30 seconds.",
    };
  }
  if (elapsed < 45) {
    return {
      headline: `${action}…`,
      sub: "Pro model is busy — preparing backup.",
    };
  }
  return {
    headline: "Using backup model…",
    sub: "Almost done.",
  };
}
