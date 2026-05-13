// Stage 24 — Client-side before/after PDF builder.
// A4 landscape document with a VisualBuild header (logo + business name +
// brand accent), title block, side-by-side Before / After images with framed
// captions, and a small footer with disclaimer + branding.

import { PDFDocument, PDFImage, StandardFonts, rgb } from "pdf-lib";

type BuildArgs = {
  originalUrl: string;
  generatedUrl: string;
  categoryLabel: string;
  optionLabel: string;
  projectName: string;
  businessName: string;
};

const DISCLAIMER =
  "Visualization only. Actual results may vary based on materials and installation.";

// Brand blue, roughly matching --brand: oklch(0.58 0.19 252) → ≈ #3A66E8
const BRAND = rgb(0.227, 0.4, 0.91);
const INK = rgb(0.07, 0.09, 0.16);
const BODY = rgb(0.34, 0.39, 0.5);
const MUTED = rgb(0.56, 0.6, 0.7);
const HAIRLINE = rgb(0.88, 0.9, 0.94);
const BACKDROP = rgb(0.97, 0.98, 0.99);

function detectFormat(bytes: Uint8Array): "jpg" | "png" {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  return "jpg";
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

async function fetchOptionalLogo(pdf: PDFDocument): Promise<PDFImage | null> {
  try {
    const bytes = await fetchBytes("/logo.png");
    return await pdf.embedPng(bytes);
  } catch {
    return null;
  }
}

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export async function buildBeforeAfterPdf(args: BuildArgs): Promise<Blob> {
  const [origBytes, genBytes] = await Promise.all([
    fetchBytes(args.originalUrl),
    fetchBytes(args.generatedUrl),
  ]);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await fetchOptionalLogo(pdf);

  // A4 landscape, PDF points.
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 40;
  const GUTTER = 20;

  const page = pdf.addPage([PAGE_W, PAGE_H]);

  // ── Header: brand accent strip + logo + business name ──────────────────
  const HEADER_H = 64;
  // Soft tinted backdrop behind the header.
  page.drawRectangle({
    x: 0,
    y: PAGE_H - HEADER_H,
    width: PAGE_W,
    height: HEADER_H,
    color: BACKDROP,
  });
  // Brand accent bar along the very top.
  page.drawRectangle({
    x: 0,
    y: PAGE_H - 4,
    width: PAGE_W,
    height: 4,
    color: BRAND,
  });

  const headerCenterY = PAGE_H - HEADER_H / 2;
  let leftCursorX = MARGIN;
  if (logo) {
    const logoH = 30;
    const logoW = (logo.width / logo.height) * logoH;
    page.drawImage(logo, {
      x: MARGIN,
      y: headerCenterY - logoH / 2,
      width: logoW,
      height: logoH,
    });
    leftCursorX = MARGIN + logoW + 12;
  }
  page.drawText("VisualBuild", {
    x: leftCursorX,
    y: headerCenterY + 2,
    size: 13,
    font: fontBold,
    color: INK,
  });
  page.drawText("AI home transformation preview", {
    x: leftCursorX,
    y: headerCenterY - 12,
    size: 8.5,
    font,
    color: MUTED,
  });

  // Business name right-aligned in header.
  const bizLabel = args.businessName.trim() || "Your Business";
  const bizLabelW = fontBold.widthOfTextAtSize(bizLabel, 12);
  const datePrefix = "Prepared by";
  const datePrefixW = font.widthOfTextAtSize(datePrefix, 8.5);
  page.drawText(datePrefix, {
    x: PAGE_W - MARGIN - Math.max(bizLabelW, datePrefixW),
    y: headerCenterY + 4,
    size: 8.5,
    font,
    color: MUTED,
  });
  page.drawText(bizLabel, {
    x: PAGE_W - MARGIN - bizLabelW,
    y: headerCenterY - 10,
    size: 12,
    font: fontBold,
    color: INK,
  });

  // ── Title block beneath the header ─────────────────────────────────────
  const TITLE_TOP = PAGE_H - HEADER_H - 18;
  page.drawText(args.projectName, {
    x: MARGIN,
    y: TITLE_TOP,
    size: 16,
    font: fontBold,
    color: INK,
  });
  const subtitle = `${args.categoryLabel} · ${args.optionLabel}`;
  page.drawText(subtitle, {
    x: MARGIN,
    y: TITLE_TOP - 18,
    size: 10.5,
    font,
    color: BODY,
  });
  const dateLabel = todayLabel();
  const dateLabelW = font.widthOfTextAtSize(dateLabel, 9);
  page.drawText(dateLabel, {
    x: PAGE_W - MARGIN - dateLabelW,
    y: TITLE_TOP - 4,
    size: 9,
    font,
    color: MUTED,
  });

  // ── Image area: framed Before / After cards ────────────────────────────
  const FOOTER_H = 36;
  const CARD_TOP = TITLE_TOP - 32;
  const CARD_BOTTOM = MARGIN + FOOTER_H;
  const cardW = (PAGE_W - 2 * MARGIN - GUTTER) / 2;
  const cardH = CARD_TOP - CARD_BOTTOM;
  const CAPTION_H = 26;
  const IMG_PAD = 8;
  const imgBoxW = cardW - 2 * IMG_PAD;
  const imgBoxH = cardH - CAPTION_H - 2 * IMG_PAD;

  const origFmt = detectFormat(origBytes);
  const genFmt = detectFormat(genBytes);
  const origImg =
    origFmt === "jpg" ? await pdf.embedJpg(origBytes) : await pdf.embedPng(origBytes);
  const genImg =
    genFmt === "jpg" ? await pdf.embedJpg(genBytes) : await pdf.embedPng(genBytes);

  function fitInBox(natW: number, natH: number) {
    const scale = Math.min(imgBoxW / natW, imgBoxH / natH);
    return { w: natW * scale, h: natH * scale };
  }

  const orig = fitInBox(origImg.width, origImg.height);
  const gen = fitInBox(genImg.width, genImg.height);

  const leftCardX = MARGIN;
  const rightCardX = MARGIN + cardW + GUTTER;

  function drawCard(
    x: number,
    label: string,
    accent: ReturnType<typeof rgb>,
    img: PDFImage,
    fitted: { w: number; h: number },
  ) {
    // Card backdrop.
    page.drawRectangle({
      x,
      y: CARD_BOTTOM,
      width: cardW,
      height: cardH,
      color: rgb(1, 1, 1),
      borderColor: HAIRLINE,
      borderWidth: 0.75,
    });
    // Caption bar at the top of the card.
    page.drawRectangle({
      x,
      y: CARD_TOP - CAPTION_H,
      width: cardW,
      height: CAPTION_H,
      color: BACKDROP,
    });
    // Accent dot + label.
    page.drawCircle({
      x: x + 14,
      y: CARD_TOP - CAPTION_H / 2,
      size: 3.5,
      color: accent,
    });
    page.drawText(label, {
      x: x + 24,
      y: CARD_TOP - CAPTION_H / 2 - 4,
      size: 11,
      font: fontBold,
      color: INK,
    });
    // Image, centered in the lower region.
    const imgRegionTop = CARD_TOP - CAPTION_H;
    const imgRegionBottom = CARD_BOTTOM;
    const imgRegionH = imgRegionTop - imgRegionBottom;
    page.drawImage(img, {
      x: x + (cardW - fitted.w) / 2,
      y: imgRegionBottom + (imgRegionH - fitted.h) / 2,
      width: fitted.w,
      height: fitted.h,
    });
  }

  drawCard(leftCardX, "Before", MUTED, origImg, orig);
  drawCard(rightCardX, `After · ${args.optionLabel}`, BRAND, genImg, gen);

  // ── Footer: hairline + disclaimer + brand mark ─────────────────────────
  const FOOTER_TOP_Y = MARGIN + 24;
  page.drawLine({
    start: { x: MARGIN, y: FOOTER_TOP_Y },
    end: { x: PAGE_W - MARGIN, y: FOOTER_TOP_Y },
    thickness: 0.5,
    color: HAIRLINE,
  });
  page.drawText(DISCLAIMER, {
    x: MARGIN,
    y: FOOTER_TOP_Y - 14,
    size: 8.5,
    font,
    color: MUTED,
  });
  const mark = "Generated by VisualBuild";
  const markW = fontBold.widthOfTextAtSize(mark, 8.5);
  page.drawText(mark, {
    x: PAGE_W - MARGIN - markW,
    y: FOOTER_TOP_Y - 14,
    size: 8.5,
    font: fontBold,
    color: BRAND,
  });

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}
