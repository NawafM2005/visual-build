import Link from "next/link";
import { redirect } from "next/navigation";
import AppNav from "@/components/AppNav";
import { getCurrentUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Logged-in user exists in auth but has no business_users row (skip for admin)
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!user.businessId && user.email !== adminEmail) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="max-w-sm text-center">
          <h1 className="text-xl font-semibold">Account not configured</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account hasn&apos;t been linked to a business yet. Please
            contact support to get set up.
          </p>
          <a
            href="/contact"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-foreground hover:opacity-90"
          >
            Contact support
          </a>
        </div>
      </div>
    );
  }

  // Admin is identified by email (the account may be auto-linked to an
  // "__admin__" business once it generates, so businessId isn't reliable).
  const isAdmin = !!adminEmail && user.email === adminEmail;
  const showTrialEndedBanner = !isAdmin && !!user.businessId && !user.hasAccess;

  return (
    <div className="flex h-dvh flex-col">
      <AppNav
        businessName={isAdmin ? "Admin" : user.businessName}
        userEmail={user.email}
        userName={user.name}
        canBill={!!user.businessId && !isAdmin}
        isAdmin={isAdmin}
      />
      {showTrialEndedBanner && (
        <Link
          href="/billing"
          className="flex shrink-0 items-center justify-center gap-2 bg-brand px-4 py-2 text-center text-xs font-semibold text-brand-foreground transition hover:opacity-90 sm:text-sm"
        >
          {user.accessState === "canceled"
            ? "Your subscription is inactive — set up billing to keep generating →"
            : "Your free trial has ended — set up billing to keep generating →"}
        </Link>
      )}
      {/* pb-14 on mobile reserves space for the fixed bottom tab bar.
          overflow-hidden locks page-level scrolling so panels scroll internally. */}
      <div className="flex flex-1 flex-col min-h-0 overflow-hidden pb-14 md:pb-0">
        {children}
      </div>
    </div>
  );
}
