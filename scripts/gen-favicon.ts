// One-off: ask Gemini for a punchy VisualBuild favicon, then sharp it down to
// the sizes Next.js App Router auto-resolves from src/app/*.
//
// Run:  npx tsx --env-file=.env.local scripts/gen-favicon.ts

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";

const PROMPT = `Design a SQUARE APP ICON for a brand called VisualBuild.

VisualBuild is an AI tool that lets contractors show a customer what their house
will look like with a new roof, driveway, or front door — instantly, from one photo.

THE ICON MUST:
- Be a single flat-design graphic. NO photograph, NO 3D render, NO gradients,
  NO drop shadows, NO bevels, NO text, NO letters, NO words, NO ornament.
- Read instantly at 32x32 pixels with a crisp silhouette.
- Use a SOLID, ROUNDED-SQUARE background in a bold, vibrant brand BLUE
  (close to #3A66E8 — saturated, modern, confident). The corner radius should
  be ~22% of the icon size (iOS-style squircle feel).
- Foreground is a SIMPLE WHITE HOUSE SILHOUETTE: a small home with a clean
  triangular pitched roof, a single rectangular door, and ONE small square
  window. Strong, even line weight. No siding texture, no shingles, no
  perspective — pure front-facing geometric silhouette.
- A SMALL WHITE FOUR-POINT SPARKLE / TWINKLE shape sits at the upper-RIGHT
  area of the icon, slightly overlapping the roof corner. The sparkle is the
  AI / transformation signal. Make it noticeable but smaller than the house.
- The house + sparkle together should fill roughly 60-70% of the canvas,
  centered, with generous breathing room.
- ONLY two colors total: brand blue (background) and white (foreground).
  No third accent.

OUTPUT: 1024 x 1024 pixels, perfect square. Sharp vector-like edges. The icon
must look professional, friendly, and modern — like an icon you'd see on the
home screen of a top design-led SaaS app.`;

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY missing — check .env.local");
  }

  console.log(`[favicon] model=${MODEL}`);
  console.log(`[favicon] requesting…`);

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts: [{ text: PROMPT }] }],
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (!imgPart?.inlineData?.data) {
    const finishReason = response.candidates?.[0]?.finishReason;
    const textOnly = parts
      .map((p) => p.text)
      .filter(Boolean)
      .join(" ")
      .trim();
    throw new Error(
      `Gemini returned no image (finishReason=${finishReason ?? "unknown"})${
        textOnly ? `: ${textOnly}` : ""
      }`,
    );
  }

  const rawBuffer = Buffer.from(imgPart.inlineData.data, "base64");
  console.log(`[favicon] raw image bytes=${rawBuffer.length}`);

  const scriptOutDir = resolve(root, "scripts/out");
  await mkdir(scriptOutDir, { recursive: true });

  // Rounded-square alpha mask. Gemini renders the icon on a white canvas;
  // composite this mask so the corners outside the blue squircle become
  // transparent (no white halo when the favicon shows on dark UIs / iOS).
  // Radius is tuned to sit just inside the visible blue edge to clip the
  // anti-aliased white halo. Adjust if a future generation has a different
  // visual corner radius.
  const ICON_SIZE = 1024;
  const CORNER_RADIUS = 210;
  const maskSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_SIZE}" height="${ICON_SIZE}"><rect x="0" y="0" width="${ICON_SIZE}" height="${ICON_SIZE}" rx="${CORNER_RADIUS}" ry="${CORNER_RADIUS}" fill="white"/></svg>`,
  );
  const mask = await sharp(maskSvg).png().toBuffer();

  // 1024 master — masked to transparent corners; kept for review / re-export.
  const master = await sharp(rawBuffer)
    .resize(ICON_SIZE, ICON_SIZE, { fit: "cover" })
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png({ compressionLevel: 9, force: true })
    .toBuffer();
  await writeFile(resolve(scriptOutDir, "favicon-master.png"), master);
  console.log(`saved scripts/out/favicon-master.png (1024x1024)`);

  // Next.js App Router auto-resolves these by filename → adds the correct
  // <link rel="icon"> / <link rel="apple-touch-icon"> tags for us.
  const appDir = resolve(root, "src/app");

  const icon = await sharp(master)
    .resize(64, 64, { fit: "cover", kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(resolve(appDir, "icon.png"), icon);
  console.log(`saved src/app/icon.png (64x64)`);

  const apple = await sharp(master)
    .resize(180, 180, { fit: "cover", kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(resolve(appDir, "apple-icon.png"), apple);
  console.log(`saved src/app/apple-icon.png (180x180)`);

  // Legacy /favicon.ico — wrap a 32x32 PNG inside an ICO container so older
  // browsers and direct /favicon.ico fetches stay fresh. Turbopack's ICO
  // decoder requires the embedded PNG to be RGBA, so ensureAlpha() + force.
  const ico32 = await sharp(master)
    .resize(32, 32, { fit: "cover", kernel: "lanczos3" })
    .ensureAlpha()
    .png({ compressionLevel: 9, force: true })
    .toBuffer();
  const icoBytes = wrapPngInIco(ico32);
  await writeFile(resolve(appDir, "favicon.ico"), icoBytes);
  console.log(`saved src/app/favicon.ico (32x32 PNG-in-ICO)`);

  console.log(`\ndone. Review scripts/out/favicon-master.png first, then ship.`);
}

// Minimal single-image ICO encoder. PNG-in-ICO is valid since Windows Vista
// and supported by every browser that still asks for /favicon.ico.
function wrapPngInIco(png: Buffer): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // image count

  const entry = Buffer.alloc(16);
  entry.writeUInt8(32, 0); // width (0 = 256)
  entry.writeUInt8(32, 1); // height
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(png.length, 8); // image size
  entry.writeUInt32LE(6 + 16, 12); // offset to image data

  return Buffer.concat([header, entry, png]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
