// Stage 24 — Client-side before/after PDF builder.
// A4 landscape document with a VisualBuild header (logo + business name +
// brand accent), title block, side-by-side Before / After images with framed
// captions, and a small footer with disclaimer + branding.

import { PDFDocument, PDFFont, PDFImage, StandardFonts, rgb } from "pdf-lib";
import type { Estimate } from "@/lib/pricing-tables/types";

type BuildArgs = {
  originalUrl: string;
  generatedUrl: string;
  categoryLabel: string;
  optionLabel: string;
  projectName: string;
  businessName: string;
  // When supplied, a second "Estimated cost" page is appended.
  estimate?: Estimate;
  estimateConfidence?: "normal" | "low";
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

  if (args.estimate) {
    drawEstimatePage(pdf, { font, fontBold }, logo, args, args.estimate, args.estimateConfidence);
  }

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

// ── Second page: itemized cost estimate ───────────────────────────────────
function drawEstimatePage(
  pdf: PDFDocument,
  fonts: { font: PDFFont; fontBold: PDFFont },
  logo: PDFImage | null,
  args: BuildArgs,
  estimate: Estimate,
  confidence: "normal" | "low" = "normal",
) {
  const { font, fontBold } = fonts;
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 40;
  const page = pdf.addPage([PAGE_W, PAGE_H]);

  const fmt = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: estimate.currency,
    maximumFractionDigits: 0,
  });

  function drawRight(
    text: string,
    rightX: number,
    y: number,
    size: number,
    f: PDFFont,
    color: ReturnType<typeof rgb>,
  ) {
    page.drawText(text, { x: rightX - f.widthOfTextAtSize(text, size), y, size, font: f, color });
  }

  // Header — brand accent + backdrop, mirroring page 1.
  const HEADER_H = 64;
  page.drawRectangle({ x: 0, y: PAGE_H - HEADER_H, width: PAGE_W, height: HEADER_H, color: BACKDROP });
  page.drawRectangle({ x: 0, y: PAGE_H - 4, width: PAGE_W, height: 4, color: BRAND });
  const headerCenterY = PAGE_H - HEADER_H / 2;
  let leftCursorX = MARGIN;
  if (logo) {
    const logoH = 30;
    const logoW = (logo.width / logo.height) * logoH;
    page.drawImage(logo, { x: MARGIN, y: headerCenterY - logoH / 2, width: logoW, height: logoH });
    leftCursorX = MARGIN + logoW + 12;
  }
  page.drawText("VisualBuild", { x: leftCursorX, y: headerCenterY + 2, size: 13, font: fontBold, color: INK });
  page.drawText("Estimated project cost", { x: leftCursorX, y: headerCenterY - 12, size: 8.5, font, color: MUTED });
  const bizLabel = args.businessName.trim() || "Your Business";
  drawRight(bizLabel, PAGE_W - MARGIN, headerCenterY - 10, 12, fontBold, INK);
  drawRight("Prepared by", PAGE_W - MARGIN, headerCenterY + 4, 8.5, font, MUTED);

  // Title block.
  const TITLE_TOP = PAGE_H - HEADER_H - 18;
  page.drawText("Estimated cost", { x: MARGIN, y: TITLE_TOP, size: 16, font: fontBold, color: INK });
  page.drawText(`${args.categoryLabel} · ${args.optionLabel}`, {
    x: MARGIN,
    y: TITLE_TOP - 18,
    size: 10.5,
    font,
    color: BODY,
  });
  const areaText = `~${Math.round(estimate.areaSqFt).toLocaleString()} sq ft · ${estimate.currency}`;
  drawRight(areaText, PAGE_W - MARGIN, TITLE_TOP - 2, 9, font, MUTED);
  if (confidence === "low") {
    drawRight("Low-confidence area estimate", PAGE_W - MARGIN, TITLE_TOP - 16, 8.5, font, MUTED);
  }

  // Table geometry.
  const labelX = MARGIN + 12;
  const qtyRightX = 540;
  const unitRightX = 680;
  const subtotalRightX = PAGE_W - MARGIN - 12;
  const rowH = 24;
  let y = TITLE_TOP - 48;

  // Column header band.
  page.drawRectangle({
    x: MARGIN,
    y: y - 6,
    width: PAGE_W - 2 * MARGIN,
    height: rowH,
    color: BACKDROP,
  });
  const headTextY = y + rowH / 2 - 9;
  page.drawText("Line item", { x: labelX, y: headTextY, size: 9, font: fontBold, color: BODY });
  drawRight("Qty", qtyRightX, headTextY, 9, fontBold, BODY);
  drawRight("Unit price", unitRightX, headTextY, 9, fontBold, BODY);
  drawRight("Subtotal", subtotalRightX, headTextY, 9, fontBold, BODY);
  y -= rowH;

  // Material rows.
  for (const m of estimate.materials) {
    const textY = y + rowH / 2 - 9;
    page.drawText(m.label, { x: labelX, y: textY, size: 10, font, color: INK });
    drawRight(m.qty.toLocaleString(undefined, { maximumFractionDigits: 0 }), qtyRightX, textY, 10, font, BODY);
    drawRight(`${fmt.format(m.unitPrice)}/${m.unit}`, unitRightX, textY, 10, font, BODY);
    drawRight(fmt.format(m.subtotal), subtotalRightX, textY, 10, fontBold, INK);
    page.drawLine({
      start: { x: MARGIN, y: y - 6 },
      end: { x: PAGE_W - MARGIN, y: y - 6 },
      thickness: 0.5,
      color: HAIRLINE,
    });
    y -= rowH;
  }

  // Labor range row.
  const laborY = y + rowH / 2 - 9;
  page.drawText("Labor (installed)", { x: labelX, y: laborY, size: 10, font: fontBold, color: INK });
  drawRight("range", unitRightX, laborY, 9, font, MUTED);
  drawRight(`${fmt.format(estimate.laborLow)} – ${fmt.format(estimate.laborHigh)}`, subtotalRightX, laborY, 10, fontBold, INK);
  y -= rowH;

  // Total range row.
  page.drawRectangle({
    x: MARGIN,
    y: y - 6,
    width: PAGE_W - 2 * MARGIN,
    height: rowH,
    color: rgb(0.93, 0.95, 1),
  });
  const totalY = y + rowH / 2 - 9;
  page.drawText("Total range", { x: labelX, y: totalY, size: 11, font: fontBold, color: INK });
  drawRight(`${fmt.format(estimate.totalLow)} – ${fmt.format(estimate.totalHigh)}`, subtotalRightX, totalY, 12, fontBold, BRAND);
  y -= rowH + 6;

  // Notes.
  if (estimate.notes) {
    page.drawText(estimate.notes, { x: MARGIN, y, size: 8.5, font, color: BODY });
    y -= 16;
  }

  // Footer — hairline + disclaimer + brand mark.
  const FOOTER_TOP_Y = MARGIN + 24;
  page.drawLine({
    start: { x: MARGIN, y: FOOTER_TOP_Y },
    end: { x: PAGE_W - MARGIN, y: FOOTER_TOP_Y },
    thickness: 0.5,
    color: HAIRLINE,
  });
  page.drawText(
    "Rough estimate from photo analysis. Use a site visit for a binding quote.",
    { x: MARGIN, y: FOOTER_TOP_Y - 14, size: 8.5, font, color: MUTED },
  );
  const mark = "Generated by VisualBuild";
  drawRight(mark, PAGE_W - MARGIN, FOOTER_TOP_Y - 14, 8.5, fontBold, BRAND);
}
