import { cookies } from "next/headers";
import type { Metadata } from "next";
import TryDashboardClient from "@/components/TryDashboardClient";

export const metadata: Metadata = {
  title: "Try It Free",
  description:
    "Try VisualBuild's full dashboard free. Upload a photo or pull one by address, clean it up, and generate photorealistic before/after visuals — 3 free actions, no account needed.",
  openGraph: {
    title: "Try VisualBuild Free — Full Dashboard, 3 Free Actions",
    description:
      "Upload or pull a house photo from any address, run AI cleanup, and pick from 5 categories of materials. 3 free actions, no account.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VisualBuild before and after home transformation" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export default async function TryPage() {
  const cookieStore = await cookies();
  const raw = cookieStore.get("vb_try_count")?.value ?? "0";
  const initialCount = Math.min(3, Math.max(0, parseInt(raw, 10) || 0));

  return <TryDashboardClient initialCount={initialCount} />;
}
