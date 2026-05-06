// Stage 24 — Client-side before/after PDF builder.
// Composes an A4 landscape document with a title, subtitle, two scaled images
// side-by-side (Before / After), and a disclaimer footer.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

type BuildArgs = {
  originalUrl: string;
  generatedUrl: string;
  categoryLabel: string;
  optionLabel: string;
  projectName: string;
};

const DISCLAIMER =
  "Visualization only. Actual results may vary based on materials and installation.";

// Sniff the first bytes of an image buffer to decide between JPEG and PNG.
// pdf-lib needs the right embed function.
function detectFormat(bytes: Uint8Array): "jpg" | "png" {
  // JPEG starts with 0xFF 0xD8 0xFF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  // PNG starts with 0x89 0x50 0x4E 0x47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  // Default to JPEG — matches what the generate API stores.
  return "jpg";
}

async function fetchImage(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image (${res.status})`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export async function buildBeforeAfterPdf(args: BuildArgs): Promise<Blob> {
  const [origBytes, genBytes] = await Promise.all([
    fetchImage(args.originalUrl),
    fetchImage(args.generatedUrl),
  ]);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // A4 landscape, in PDF points (72 dpi). 595 x 842 portrait → swap.
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 36;
  const GUTTER = 24;
  const TITLE_AREA = 56;
  const FOOTER_AREA = 32;

  const page = pdf.addPage([PAGE_W, PAGE_H]);

  // Title + subtitle
  const title = `VisualBuild — ${args.projectName}`;
  const subtitle = `${args.categoryLabel} • ${args.optionLabel}`;
  page.drawText(title, {
    x: MARGIN,
    y: PAGE_H - MARGIN - 4,
    size: 16,
    font: fontBold,
    color: rgb(0.07, 0.09, 0.16),
  });
  page.drawText(subtitle, {
    x: MARGIN,
    y: PAGE_H - MARGIN - 24,
    size: 11,
    font,
    color: rgb(0.4, 0.45, 0.55),
  });

  // Image area: split horizontally into two boxes.
  const imageAreaTop = PAGE_H - MARGIN - TITLE_AREA;
  const imageAreaBottom = MARGIN + FOOTER_AREA;
  const boxW = (PAGE_W - 2 * MARGIN - GUTTER) / 2;
  const boxH = imageAreaTop - imageAreaBottom - 18; // leave room for caption

  const origFmt = detectFormat(origBytes);
  const genFmt = detectFormat(genBytes);
  const origImg = origFmt === "jpg" ? await pdf.embedJpg(origBytes) : await pdf.embedPng(origBytes);
  const genImg = genFmt === "jpg" ? await pdf.embedJpg(genBytes) : await pdf.embedPng(genBytes);

  function fitInBox(natW: number, natH: number) {
    const scale = Math.min(boxW / natW, boxH / natH);
    return { w: natW * scale, h: natH * scale };
  }

  const orig = fitInBox(origImg.width, origImg.height);
  const gen = fitInBox(genImg.width, genImg.height);

  const leftBoxX = MARGIN;
  const rightBoxX = MARGIN + boxW + GUTTER;

  // Center each image within its box.
  page.drawImage(origImg, {
    x: leftBoxX + (boxW - orig.w) / 2,
    y: imageAreaBottom + 18 + (boxH - orig.h) / 2,
    width: orig.w,
    height: orig.h,
  });
  page.drawImage(genImg, {
    x: rightBoxX + (boxW - gen.w) / 2,
    y: imageAreaBottom + 18 + (boxH - gen.h) / 2,
    width: gen.w,
    height: gen.h,
  });

  // Captions
  page.drawText("Before", {
    x: leftBoxX,
    y: imageAreaBottom + 4,
    size: 10,
    font: fontBold,
    color: rgb(0.4, 0.45, 0.55),
  });
  page.drawText(`After — ${args.optionLabel}`, {
    x: rightBoxX,
    y: imageAreaBottom + 4,
    size: 10,
    font: fontBold,
    color: rgb(0.4, 0.45, 0.55),
  });

  // Footer disclaimer
  page.drawText(DISCLAIMER, {
    x: MARGIN,
    y: 16,
    size: 9,
    font,
    color: rgb(0.55, 0.6, 0.7),
  });

  const bytes = await pdf.save();
  // pdf-lib returns a Uint8Array; wrap in a Blob for browser download.
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}
