import { APP_STORE_URL } from "@/lib/appStore";
import { cn } from "@/lib/utils";

type Variant = "badge" | "inline" | "compact";

type Props = {
  variant?: Variant;
  className?: string;
};

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
      fill="currentColor"
    >
      <path d="M17.05 12.04c-.03-3.05 2.49-4.51 2.6-4.59-1.42-2.07-3.62-2.36-4.4-2.39-1.87-.19-3.65 1.1-4.6 1.1-.95 0-2.41-1.07-3.96-1.04-2.04.03-3.92 1.19-4.97 3.01-2.12 3.68-.54 9.13 1.53 12.12 1.01 1.46 2.21 3.1 3.79 3.04 1.52-.06 2.1-.99 3.94-.99 1.84 0 2.36.99 3.97.96 1.64-.03 2.68-1.49 3.69-2.96 1.16-1.7 1.64-3.35 1.67-3.44-.04-.02-3.2-1.23-3.26-4.82zM14.04 3.06c.84-1.01 1.4-2.42 1.25-3.82-1.21.05-2.67.8-3.53 1.81-.78.9-1.46 2.33-1.28 3.71 1.35.11 2.72-.69 3.56-1.7z" />
    </svg>
  );
}

export default function AppStoreBadge({ variant = "badge", className }: Props) {
  const base =
    "inline-flex cursor-pointer items-center gap-2 rounded-xl bg-black text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/40";

  if (variant === "compact") {
    return (
      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noopener"
        aria-label="Download VisualBuild on the App Store"
        className={cn(base, "px-3 py-1.5 text-xs font-semibold", className)}
      >
        <AppleLogo className="size-3.5" />
        <span>iOS app</span>
      </a>
    );
  }

  if (variant === "inline") {
    return (
      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noopener"
        aria-label="Download VisualBuild on the App Store"
        className={cn(base, "px-4 py-2 text-sm font-semibold", className)}
      >
        <AppleLogo className="size-4" />
        <span className="flex flex-col leading-none">
          <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">
            Download on the
          </span>
          <span className="mt-0.5">App Store</span>
        </span>
      </a>
    );
  }

  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener"
      aria-label="Download VisualBuild on the App Store"
      className={cn(base, "px-5 py-2.5", className)}
    >
      <AppleLogo className="size-6" />
      <span className="flex flex-col leading-none text-left">
        <span className="text-[10px] font-medium uppercase tracking-wider text-white/75">
          Download on the
        </span>
        <span className="mt-1 text-base font-semibold">App Store</span>
      </span>
    </a>
  );
}
