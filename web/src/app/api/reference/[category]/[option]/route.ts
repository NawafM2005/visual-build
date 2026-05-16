import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { NextResponse } from "next/server";
import {
  CATEGORIES,
  builtinReferenceDiskPath,
  getOption,
  type CategoryId,
} from "@/lib/categories";

export const runtime = "nodejs";

const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

function isCategoryId(v: string): v is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(v);
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ category: string; option: string }> },
) {
  const { category, option } = await params;
  if (!isCategoryId(category)) {
    return NextResponse.json({ error: "unknown category" }, { status: 404 });
  }
  const opt = getOption(category, option);
  if (!opt) {
    return NextResponse.json({ error: "unknown option" }, { status: 404 });
  }

  const abs = resolve(process.cwd(), builtinReferenceDiskPath(category, option));
  const raw = await readFile(abs);

  const thumb = await sharp(raw)
    .resize(320, 320, { fit: "cover" })
    .png()
    .toBuffer();

  return new NextResponse(new Uint8Array(thumb), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
