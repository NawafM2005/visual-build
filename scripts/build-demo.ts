import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { CATEGORIES, type CategoryId } from "../src/lib/categories";
import { generateEdit } from "../src/lib/gemini";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const DEMO_CATEGORY_IDS: readonly CategoryId[] = ["roof", "driveway"];

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY missing — check .env.local");
  }

  const housePath = resolve(root, "scripts/test-house.jpg");
  const houseBuffer = await readFile(housePath);
  const outDir = resolve(root, "public/demo");
  await mkdir(outDir, { recursive: true });

  await copyFile(housePath, resolve(outDir, "original.jpg"));
  console.log(`saved public/demo/original.jpg`);

  // Optional CLI filter: `npm run build:demo -- roof:metal-red driveway:asphalt`
  const targets = process.argv.slice(2);
  const targetSet = targets.length > 0 ? new Set(targets) : null;

  const demoCategories = CATEGORIES.filter((c) =>
    DEMO_CATEGORY_IDS.includes(c.id),
  );
  const allPairs = demoCategories.flatMap((c) =>
    c.options.map((o) => ({ category: c, opt: o })),
  );
  const pairs = targetSet
    ? allPairs.filter(({ category, opt }) =>
        targetSet.has(`${category.id}:${opt.id}`),
      )
    : allPairs;

  if (targetSet && pairs.length === 0) {
    throw new Error(
      `No matching pairs for: ${[...targetSet].join(", ")}. Use <categoryId>:<optionId>.`,
    );
  }

  const total = pairs.length;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  let i = 0;
  let failures = 0;

  for (const { category, opt } of pairs) {
    if (i > 0) {
      console.log("  waiting 15s (rate limit)...");
      await sleep(15_000);
    }
    i++;
    const label = `${category.id}/${opt.id}`;
    const start = Date.now();
    try {
      const result = await generateEdit({
        userImageBuffer: houseBuffer,
        mimeType: "image/jpeg",
        categoryId: category.id,
        optionId: opt.id,
      });
      const ms = Date.now() - start;
      const jpeg =
        result.mimeType === "image/jpeg"
          ? result.imageBuffer
          : await sharp(result.imageBuffer).jpeg({ quality: 92 }).toBuffer();
      const outPath = resolve(outDir, `${category.id}-${opt.id}.jpg`);
      await writeFile(outPath, jpeg);
      console.log(
        `[${i}/${total}] ${label} ok in ${ms}ms (${(jpeg.length / 1024).toFixed(0)} KB)`,
      );
    } catch (err) {
      failures++;
      const ms = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[${i}/${total}] ${label} FAILED in ${ms}ms: ${msg}`);
    }
  }

  if (failures > 0) {
    console.error(`\n${failures}/${total} combos failed`);
    process.exit(1);
  }
  console.log(`\nAll ${total} demo images generated under public/demo/.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
