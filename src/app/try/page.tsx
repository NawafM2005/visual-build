import { cookies } from "next/headers";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import TryClient from "@/components/TryClient";

export const metadata: Metadata = {
  title: "Try It Free",
  description:
    "See your house transformed by AI — no account needed. 2 free generations, roof and driveway.",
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
