// Build the splash icon deterministically from the app icon.
// Crops the app icon into a rounded-corner card and places it on a
// fully transparent canvas, so the splash plugin sees a real alpha
// channel (instead of the light-grey background Gemini ships).

import sharp from "sharp";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "../..");
const ICON = resolve(REPO, "mobile/assets/images/icon.png");
const OUT = resolve(REPO, "mobile/assets/images/splash-icon.png");
const SIZE = 1024;
const CARD = 720;
const RADIUS = Math.round(CARD * 0.22);

async function main() {
  const cardMask = Buffer.from(
    `<svg width="${CARD}" height="${CARD}"><rect x="0" y="0" width="${CARD}" height="${CARD}" rx="${RADIUS}" ry="${RADIUS}" fill="#fff"/></svg>`,
  );

  const cardBuf = await sharp(ICON)
    .resize(CARD, CARD, { fit: "cover" })
    .composite([{ input: cardMask, blend: "dest-in" }])
    .png()
    .toBuffer();

  const offset = Math.round((SIZE - CARD) / 2);
  await sharp({
    create: {
      width: SIZE,
      height: SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: cardBuf, top: offset, left: offset }])
    .png({ compressionLevel: 9 })
    .toFile(OUT);

  const meta = await sharp(OUT).metadata();
  console.log(
    `wrote ${OUT} · ${meta.width}×${meta.height} · hasAlpha=${meta.hasAlpha}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
