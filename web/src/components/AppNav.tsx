"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, BarChart2, Layers, CreditCard, Shield, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

const BASE_TABS = [
  { href: "/dashboard", label: "Generate", icon: LayoutDashboard },
  { href: "/usage", label: "Usage", icon: BarChart2 },
  { href: "/categories", label: "Categories", icon: Layers },
] as const;

const BILLING_TAB = { href: "/billing", label: "Billing", icon: CreditCard } as const;
const ADMIN_TAB = { href: "/admin", label: "Admin", icon: Shield } as const;

type Props = {
  businessName: string;
  userEmail: string;
  userName?: string | null;
  canBill?: boolean;
  isAdmin?: boolean;
};

export default function AppNav({ businessName, userEmail, userName, canBill, isAdmin }: Props) {
  const userLabel = userName?.trim() ? userName : userEmail;
  const tabs = [
    ...BASE_TABS,
    ...(canBill ? [BILLING_TAB] : []),
    ...(isAdmin ? [ADMIN_TAB] : []),
  ];
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* ── Desktop / tablet header ─────────────────────────────── */}
      <header className="sticky top-0 z-30 hidden shrink-0 border-b border-border bg-background/95 backdrop-blur md:block">
        <div className="flex h-12 items-center gap-4 px-6">
          {/* Brand + business name */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Image src="/logo.png" alt="VisualBuild" width={358} height={279} className="h-10 w-auto shrink-0" />
            <span className="text-sm font-semibold truncate">{businessName}</span>
          </div>

          {/* Tab strip */}
          <nav className="flex flex-1 items-center justify-center gap-1" aria-label="App navigation">
            {tabs.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "rounded-lg px-4 py-1.5 text-sm font-medium transition",
                    active
                      ? "bg-brand text-brand-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* User + sign-out */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden truncate text-xs text-muted-foreground lg:block" title={userEmail}>
              {userLabel}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-3.5" aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile header ───────────────────────────────────────── */}
      <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <Image src="/logo.png" alt="VisualBuild" width={358} height={279} className="h-8 w-auto shrink-0" />
          <span className="text-sm font-semibold">{businessName}</span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          aria-label="Sign out"
          className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" aria-hidden />
        </button>
      </header>

      {/* ── Mobile bottom tab bar ───────────────────────────────── */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-background/95 backdrop-blur md:hidden"
        aria-label="App navigation"
      >
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition",
                active ? "text-brand" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
