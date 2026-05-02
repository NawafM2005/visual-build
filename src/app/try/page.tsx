import { cookies } from "next/headers";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import TryClient from "@/components/TryClient";

export const metadata: Metadata = {
  title: "Try It Free",
  description:
    "Upload a photo of any house and see it transformed in seconds. 2 free AI generations — no account needed.",
  openGraph: {
    title: "Try VisualBuild Free — See Your House Transformed by AI",
    description:
      "Upload any house photo, pick a roof or driveway material, and get a photorealistic AI preview in 30 seconds. No account needed.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VisualBuild before and after home transformation" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export default async function TryPage() {
  const cookieStore = await cookies();
  const raw = cookieStore.get("vb_try_count")?.value ?? "0";
  const initialCount = Math.min(2, Math.max(0, parseInt(raw, 10) || 0));

  let sampleImages: string[] = [];
  try {
    const dir = join(process.cwd(), "public", "try-samples");
    sampleImages = readdirSync(dir)
      .filter((f) => IMAGE_EXTS.has(`.${f.split(".").pop()?.toLowerCase()}`))
      .sort()
      .map((f) => `/try-samples/${f}`);
  } catch {
    // Folder empty or not yet populated — no samples shown, upload-only mode
  }

  return <TryClient initialCount={initialCount} sampleImages={sampleImages} />;
}
