import Image from "next/image";
import Link from "next/link";
import AppStoreBadge from "@/components/AppStoreBadge";
import { CONTACT } from "@/lib/contact";

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <Image src="/logo.png" alt="VisualBuild" width={358} height={279} className="h-20 w-auto sm:h-24" />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            AI home transformation for contractors. Show customers their dream
            home in 30 seconds.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Product</h3>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <li>
              <Link href="/dashboard" className="transition hover:text-brand">
                Dashboard
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="transition hover:text-brand">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/contact" className="transition hover:text-brand">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Get in touch</h3>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <li>
              <a
                href={CONTACT.phoneHref}
                className="font-medium text-foreground transition hover:opacity-80"
              >
                {CONTACT.phoneDisplay}
              </a>
            </li>
            <li>{CONTACT.hours}</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Get the app</h3>
          <p className="mt-3 text-sm text-muted-foreground">
            VisualBuild is on the App Store.
          </p>
          <div className="mt-3">
            <AppStoreBadge variant="badge" />
          </div>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row lg:px-8">
          <span>&copy; 2026 VisualBuild. All rights reserved.</span>
          <Link href="/privacy" className="transition hover:text-brand">
            Privacy policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
