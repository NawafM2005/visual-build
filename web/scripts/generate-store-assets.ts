// generate-store-assets.ts
//
// Runs Gemini image generation against the App Store marketing asset
// prompts in sequence and writes PNGs to docs/app-store-assets-output/.
//
// Usage:
//   pnpm --filter web gen:store-assets
//
// Optional flags:
//   --variants N   Generate N versions of each asset (default 1). The
//                  model is non-deterministic — running 3 gives you
//                  three takes to pick from.
//   --only KEY     Only generate the asset whose filename contains KEY.
//
// Each prompt is intentionally varied — different layouts (centred,
// tilted, split, triptych), different decorative stickers — so the
// final 8-image set doesn't look like the same Photoshop template
// recoloured eight times.

import { GoogleGenAI } from "@google/genai";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(__dirname, "../../docs/app-store-assets-output");
const MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3-pro-image-preview";

const args = process.argv.slice(2);
const variantsIdx = args.indexOf("--variants");
const VARIANTS =
  variantsIdx >= 0
    ? Math.max(1, parseInt(args[variantsIdx + 1] ?? "1", 10) || 1)
    : 1;
const onlyIdx = args.indexOf("--only");
const ONLY = onlyIdx >= 0 ? args[onlyIdx + 1] ?? "" : "";

// ── Shared theme block ──
// Repeated verbatim in every prompt so every asset speaks the same
// visual language. Matches web/src/app/globals.css (oklch tokens) and
// mobile/tailwind.config.js.
const THEME = `
VisualBuild brand system (apply to every image — both apps share this
theme):

- STRICT RULE: NO GRADIENTS, anywhere. No background gradients, no
  radial glows, no soft spotlights, no colour fades. Every background
  and surface is a single FLAT solid colour. Hard edges only — no
  ambient brand-tinted glow under elements. The aesthetic is modern,
  minimal, flat, confident. The ONLY soft thing in the entire image is
  a subtle drop shadow under the phone mockup (purely for depth).
- Primary brand colour: hex "#5558FF" — a saturated indigo-blue-violet
  (oklch 0.58 0.19 252). Used as a flat fill for accents, primary
  buttons, selected states, and the "After" tag.
- Neutrals: backgrounds are flat pure white "#FFFFFF" or flat
  near-black "#252525"; secondary fills flat "#F7F7F7"; muted text
  "#717171"; hairline borders "#E5E5E5".
- Typeface: Geist (a clean modern grotesque sans). Geist Bold for
  headlines, Geist Regular for everything else. Inter or Helvetica
  Neue as a fallback.
- Surface design: shadcn-influenced — generous whitespace, rounded
  corners 16–24 px, thin hairline borders, flat fills. No drop
  shadows on cards or stickers (except the single phone shadow noted
  above). No glassmorphism, no blur, no glow.
- Tone: professional, confident, modern. The visual identity is closer
  to Linear / Notion / Vercel than to a hardware-store catalogue.
  Premium and flat. No stock illustration, no skeuomorphism.

`.trim();

const PRODUCT = `VisualBuild — a mobile + web app for home-renovation contractors that turns a customer's house photo into a photorealistic "after" image in 30 seconds`;

type Asset = {
  key: string;
  filename: string;
  description: string;
  prompt: string;
  // Optional post-process: resize the raw Gemini output to exactly these
  // pixel dimensions using sharp's lanczos3 kernel. Used for App Store
  // screenshots because Gemini ignores the per-prompt dimension request
  // and outputs at ~704×1520 natively. App Store iPhone 6.5"/6.7" slot
  // needs 1284×2778. Icon + splash skip this and keep native pixels.
  resizeTo?: { width: number; height: number };
  // Optional subdirectory under OUTPUT_DIR. Used to keep the iPad
  // variants separate from the iPhone screenshots.
  outputSubdir?: string;
};

// Apple App Store iPhone 6.5"/6.7" portrait screenshot spec.
const APP_STORE_SCREENSHOT = { width: 1284, height: 2778 } as const;
// Apple App Store iPad 12.9"/13" portrait screenshot spec.
const IPAD_SCREENSHOT = { width: 2064, height: 2752 } as const;

const ASSETS: Asset[] = [
  // ── 01. App icon — simple house, split before/after ───────────────
  {
    key: "icon",
    filename: "01-app-icon",
    description: "App icon — 1024×1024, simple house split vertically (before/after)",
    prompt: `${THEME}

Create a modern, very simple mobile app icon for ${PRODUCT}.

Composition:
- Perfectly square 1024×1024 canvas. No transparency. NO rounded
  corners (iOS rounds them automatically — a square with hard corners
  is correct).
- Flat solid brand-blue background ("#5558FF"). Single uniform
  colour. No gradient, no vignette, no texture, no lighting.
- Centred mark: a single SIMPLE house silhouette in pure white,
  occupying about 60% of the canvas, perfectly centred. The house is
  the iconic minimalist shape — a square body with a centred pitched
  triangular roof on top (think the classic Monopoly "house" piece, or
  the simplest "home" icon a child would draw). No chimney, no door,
  no windows, no other details. Just body + roof.
- TRANSFORMATION TREATMENT — split the house perfectly down the
  vertical centre line:
    • LEFT half of the silhouette is rendered as a HOLLOW OUTLINE
      only (thin white stroke around the left half of the body and
      roof; the interior of the left half shows the brand-blue
      background through it).
    • RIGHT half of the silhouette is rendered as a SOLID WHITE FILL
      (left half outline → right half solid).
  This split quietly says "before → after" / transformation.
- A single thin pure-white vertical seam line down the exact centre
  where the two halves meet (1-2 px stroke).
- Stroke caps flat. Roof apex sharp/mitred.
- NOTHING ELSE on the canvas. No text, no shadow, no sparkle, no
  badge, no decorative dot. Pure brand-blue square + the single
  half-outlined / half-filled house mark.

The whole point is simplicity + clarity. Reads instantly at 16×16
favicon size: a small white house, half outline, half solid. Style:
modern, geometric, premium — feels at home next to Linear, Arc,
Notion, Raycast on the App Store front page.`,
  },

  // ── 02. Splash icon — mini-icon card matching the new app icon ────
  {
    key: "splash",
    filename: "02-splash-icon",
    description: "Splash icon — 512×512 transparent PNG, brand-blue rounded card with split house mark",
    prompt: `${THEME}

Create a 512×512 PNG with a fully TRANSPARENT background. This will
be drawn at ~200pt on a white splash screen, so it should look like a
small "mini app icon" floating on white.

Composition:
- TRANSPARENT background everywhere except inside the central card.
- Centred in the canvas, a single brand-blue ("#5558FF") solid
  ROUNDED SQUARE card occupying about 75% of the canvas (≈384 px),
  with 18% rounded corners. This is the only filled element. No
  shadow, no outline, no glow.
- Inside the card: the EXACT SAME mark used in the new app icon — a
  simple iconic house silhouette (square body + centred triangular
  roof, like a Monopoly house piece, no chimney/door/windows), split
  perfectly down the vertical centre line:
    • LEFT half of the silhouette: HOLLOW OUTLINE only (thin pure
      white stroke around the left half of the body and roof; the
      interior of the left half shows the brand-blue card colour).
    • RIGHT half of the silhouette: SOLID PURE WHITE FILL.
  Thin pure-white vertical seam line down the centre where the halves
  meet (1-2 px stroke).
- The house mark inside the card occupies about 60% of the card area,
  perfectly centred.
- Stroke caps flat, roof apex sharp/mitred.

ABSOLUTELY NOTHING ELSE: no text, no second mark, no shadow, no
background fill outside the rounded card. Pure transparency around
the brand-blue card.

The result reads as a miniature version of the app icon — same
geometry, same colours, same split treatment — sitting on the splash
screen.`,
  },

  // ── 03. Hero — light editorial, filled but not busy ───────────────
  {
    key: "screenshot-1-hero",
    filename: "03-screenshot-1-hero",
    description: "Screenshot 1 — Hero (white bg, tilted phone on brand disc, feature footer)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished, App Store-quality marketing screenshot for ${PRODUCT}.
This is the FIRST screenshot a customer sees in App Store search
results — must look like flagship 2026 product marketing (Linear /
Vercel / Apple iPhone Pro launch), NOT a generic SaaS template.

Composition (LIGHT EDITORIAL layout — white canvas, well-filled with
distinct visual zones, every element has a purpose):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: flat pure white "#FFFFFF" — single uniform colour
  across the entire canvas. STRICTLY no gradient, no glow, no
  texture, no lighting effect, no noise.

UPPER ZONE — wordmark + launch tag + headline + subhead (top 45%):
- Top 5% of canvas, perfectly centred: tiny near-black "#252525"
  wordmark "VISUALBUILD" in Geist Bold, all caps, generous
  letter-spacing, ~22pt.
- Below the wordmark (around 9% from top), centred: a small
  brand-blue "#5558FF" pill chip, 80 px wide × 32 px tall, with the
  text "NEW · 2026" in pure white Geist Bold all caps inside.
- Top 14–34%: massive editorial headline in near-black "#252525",
  Geist Bold, very tight tracking (~ -2%) and tight line-height
  (~0.95), centred. Reads "Sell with a picture." wrapped to exactly
  2 lines:
      Sell with
      a picture.
  This dominates the upper half — huge type, lots of confidence.
- Just below the headline (small gap, around 36% from top): subhead
  in muted grey "#717171", Geist Regular, ~28pt, centred, exactly
  one line: "Photoreal before/after, attached to every quote."

MIDDLE ZONE — phone hero (40–82% of canvas):
- A LARGE photoreal iPhone 15 Pro mockup, rotated exactly 8 degrees
  clockwise (slight 3D tilt — NOT flat / NOT straight-on), perfectly
  centred horizontally. Takes up about 42% of canvas height.
- Directly behind the phone: a flat solid brand-blue "#5558FF" CIRCLE
  (hard edge, no glow / no fade), about 110% of the phone height in
  diameter. The phone sits on top of the disc — the disc anchors the
  composition and brings the brand colour onto the otherwise-white
  canvas. The disc rotates 0° (stays upright), only the phone tilts.
- Subtle drop shadow underneath the phone trailing at the 8° angle.
- Inside the phone screen: a photoreal before/after split filling the
  visible screen area. LEFT half: a typical suburban two-storey
  house with a worn dark asphalt roof. RIGHT half: the same house
  with a new charcoal-black metal-tile roof. Thin pure-white vertical
  divider down the centre. Small white "BEFORE" pill badge in the
  top-left corner of the screen, small brand-blue "AFTER" pill badge
  in the top-right corner.

LOWER ZONE — feature footer (bottom 14%):
- A horizontal row of THREE small evenly-spaced feature bullets,
  centred. Each bullet is composed of: a tiny brand-blue filled dot
  (12 px), then to the right of it a single line of label text in
  near-black "#252525", Geist Bold, all caps, ~14pt with generous
  letter-spacing. The three labels are:
      "30-SECOND RESULTS"   "ADDRESS LOOKUP"   "BRANDED PDFs"
  Below each label (smaller, Geist Regular, ~11pt, muted grey
  "#717171"): a one-word context word — respectively "Generate",
  "Find by address", "Share & ship". The footer reads as a clean
  three-column benefit row.
- A thin hairline "#E5E5E5" line just above the footer separating it
  from the middle zone — visual frame, not decorative.

ABSOLUTELY NO:
- No background gradient, no glow, no halo, no lighting effect.
- No floating sticker badges other than the NEW chip and the in-phone
  BEFORE / AFTER tags.
- No second phone, no sparkles, no chat bubbles, no second feature
  row, no decorative arrows.

Style reference: a Linear / Vercel landing-page hero crossed with an
Apple iPhone product page. Premium, confident, modern. Every element
present pulls its weight — no padding-just-to-fill.`,
  },

  // ── 04. Result — tilted phone with floating swatches ──────────────
  {
    key: "screenshot-2-result",
    filename: "04-screenshot-2-result",
    description: "Screenshot 2 — Result (tilted phone, floating material swatches)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (TILTED-PHONE WITH FLOATING-CHIP layout — different from
all other screenshots in the set):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: flat warm off-white "#FAFAFA", uniform colour across the
  entire canvas. NO glow, NO spotlight, NO gradient behind the phone.
  Just a single flat fill.
- Behind the phone (purely as a flat graphic element, not a glow): a
  large flat solid brand-blue "#5558FF" circle, about 60% the height
  of the phone, sitting BEHIND the phone like a hard-edged disc. The
  circle's edge is sharp, no fade. The phone sits on top of it.
- Top 30% of canvas: headline in near-black "#252525" (Geist Bold),
  wrap to 2 lines, centred: "30 seconds. Done."
- Just below: subhead in muted grey "#717171", one line, centred:
  "Upload a photo, pick a material, send the visual."
- Middle / bottom 60%: a photoreal iPhone 15 Pro mockup tilted ~12
  degrees clockwise (slight 3D rotation, not flat), centred. Soft
  realistic drop shadow that follows the tilt angle.
- Inside the phone: a side-by-side before/after of a beige stucco
  bungalow — left side original brown roof, right side new
  charcoal-black metal-tile roof. Small brand-blue "AFTER" pill badge
  on the right.

Stickers / decoration (a key visual difference from the other shots):
- Three floating material swatch chips arranged around the phone,
  each ~120px × 140px: one to the upper-left of the phone (a small
  black-asphalt-shingle texture sample on a white card with the label
  "Black Asphalt"), one to the lower-right (red metal tile sample,
  label "Red Metal"), one mid-left (concrete texture, label
  "Concrete"). Each chip has a white background, hairline border
  "#E5E5E5", rounded corners, soft shadow. They look like cards
  hovering at slightly different depths.
- A curved thin brand-blue arrow with a small arrowhead pointing from
  the "Black Asphalt" chip toward the phone screen, like an annotation.

Premium, slightly playful — like a Linear product launch graphic.`,
  },

  // ── 05. Address lookup — map background ───────────────────────────
  {
    key: "screenshot-3-address",
    filename: "05-screenshot-3-address",
    description: "Screenshot 3 — Address lookup (map-themed background)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (MAP-BACKGROUND layout — different from all other shots):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: a clean, abstract stylised map texture — pale grey
  streets and softer pale-blue blocks of buildings on an off-white
  base. NOT a real Google Maps screenshot, just a stylised
  flat-design map. Brand-blue accents on a few road intersections.
  Subtle and decorative — should feel like a Linear illustration, not
  a literal map app.
- Top 30%: bold sans-serif (Geist Bold) headline in near-black
  "#252525", wrap to 2 lines, centred: "No photo? Just the address."
- Just below: subhead in muted grey, one line: "We pull Street View
  and pick the best angle automatically."
- Centred phone (iPhone 15 Pro mockup) in the lower 60%, straight-on.
  Behind the phone: a flat white "#FFFFFF" rounded-rectangle "card"
  about 110% the size of the phone, hard edges, hairline border — the
  phone sits on this clean card so it reads cleanly against the map.
  NO halo, NO glow, just a flat card.
- Inside the phone screen: search field at top with the partially-typed
  text "1600 Pennsylvania Avenue…"; below it a small autocomplete
  dropdown showing 3 suggestions (semi-transparent); below that a
  3-column grid of three Street View thumbnails of the same house from
  Left / Front / Right angles, with the Front-on tile highlighted by a
  brand-blue 2px border.

Stickers / decoration:
- A single brand-blue location pin sticker (rounded teardrop shape
  with a white centre dot, soft drop shadow) hovering to the upper-right
  of the phone, sized like an emoji at maybe 80×100 px.
- A small route-line accent: a thin dashed brand-blue line tracing
  from the location pin down toward the phone like it's "pointing"
  at the address result.

Premium, map-themed, distinct from the other screenshots in the set.`,
  },

  // ── 06. Custom prompt — split-screen with text excerpts ───────────
  {
    key: "screenshot-4-prompt",
    filename: "06-screenshot-4-custom-prompt",
    description: "Screenshot 4 — Custom prompt (split layout with text excerpts)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (SPLIT LAYOUT — phone on right, text excerpts on left, no
other screenshot uses this):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: pure white "#FFFFFF" on the left half, flat brand-blue
  "#5558FF" on the right half, divided by a HARD straight diagonal
  edge running from approximately the top-right corner area down to
  the bottom-left area. Sharp, knife-cut seam — no fade, no blur, no
  gradient between the two colours.
- Top 25%: full-width headline area. On the left/white side, the word
  "Any" in near-black; on the right/brand-blue side, "material" in
  white — both Geist Bold, very large, the headline reading "Any
  material. Any finish." across the seam. Wrap as needed.
- Just below the headline: subhead "Describe it — we render it." in
  Geist Regular, near-black on white, centred under "Any".
- Right side bottom 65%: a photoreal iPhone 15 Pro mockup, viewed
  slightly tilted (5° counter-clockwise), partially extending off the
  right edge of the canvas (about 15% bleed).
- Inside the phone: the custom-prompt UI. A multi-line text input at
  the top containing the words "matte black metal roof with subtle
  weathering and slate-grey trim". Below the input: a before/after
  result of a craftsman-style house showing the prompt rendered as a
  new dark metal roof. A small brand-blue "Custom" pill badge in the
  corner of the after image.

Stickers / decoration (left half — feels like sticky-notes pinned to
the white wall):
- Three small white speech-bubble / sticky-note style stickers
  scattered on the left side, each containing a different example
  prompt in near-black handwritten-style text. Examples to use:
  • "charcoal limestone with copper trim"
  • "reclaimed barn-wood siding"
  • "weathered terracotta tile"
  Each sticker has a slight rotation (like ±5°), soft drop shadow,
  rounded corners.
- A thin brand-blue arrow doodle hand-drawn from one of the sticker
  notes pointing toward the phone's text input.

Editorial, split-layout, distinct from the centred-phone screenshots.`,
  },

  // ── 07. Share / Download — chat-style speech-bubble overlay ───────
  {
    key: "screenshot-5-share",
    filename: "07-screenshot-5-share",
    description: "Screenshot 5 — Share / Download (chat-style stickers)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (CHAT-OVERLAY layout — phone in centre, message bubbles
floating around it):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: flat solid pale sage "#F4F7F5" — single uniform colour
  across the entire canvas. NO gradient, NO fade to white.
- Top 25%: headline "Ship with the quote." in Geist Bold, near-black,
  centred, single line.
- Below: subhead "Branded PDF or shareable link, every time." in muted
  grey, single line, centred.
- Middle / bottom 65%: a single photoreal iPhone 15 Pro mockup,
  straight-on, with a sharper drop shadow than usual.
- Inside the phone: the Download bottom-sheet rising from the bottom,
  partially obscuring a dimmed before/after dashboard behind it. The
  sheet has the title "Download" and two large tappable rows: the
  first "Save image" with a small subtext line, the second "Download
  PDF" with subtext "Branded before/after, A4 landscape." All accents
  in brand blue.

Stickers / decoration (the distinguishing element):
- Two iMessage-style chat bubble stickers floating around the phone:
  • A light-grey received bubble in the upper-left of the canvas (not
    on the phone) containing "Wow, that looks great. Let's go ahead!"
    in near-black text.
  • A green sent bubble (iOS green "#34C759") in the lower-right
    containing "Sending you the PDF now 📎" in white text.
  Both bubbles have rounded corners, drop shadows, slight rotation
  (±3°), and sit at slightly different depths.
- A small white "PDF" file-icon sticker (rounded rectangle, folded
  corner, "PDF" label) in the upper-right of the canvas, hovering like
  a paper sticker.

Editorial, conversational, distinct from every other shot.`,
  },

  // ── 08. NEW — Power features triptych (Usage + Categories + Projects)
  {
    key: "screenshot-6-power",
    filename: "08-screenshot-6-power-features",
    description: "Screenshot 6 — Power features (Usage + Categories + Projects, triptych)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (TRIPTYCH layout — three smaller phone mockups fanned in a
row, NONE of the other screenshots use this):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- Background: pure white "#FFFFFF" with a thick brand-blue
  ("#5558FF") horizontal band running across the centre third of the
  canvas (about 35% of canvas height). The three phones sit in front
  of that band.
- Top 22% of canvas (above the blue band): bold Geist headline in
  near-black, centred, wrap to 2 lines: "Built for the whole crew."
- Just below the headline (still above the band): subhead in muted
  grey, one line: "Track usage, manage categories, share every
  project."
- Centre band (the brand-blue band area): three iPhone 15 Pro mockups
  in a row, slightly fanned — the centre phone fully upright, the
  left phone tilted ~10° counter-clockwise, the right phone tilted
  ~10° clockwise. The centre phone sits slightly forward (larger,
  closer to viewer); the side phones sit slightly back / smaller.
  Soft drop shadows.
- Phone screens (left → centre → right):
  • LEFT phone — Usage screen. Shows a clean stats card: a big
    number like "47 / 150" with the words "generations this month"
    below it, a horizontal brand-blue progress bar at about 30%, and
    a small team-members list below showing 3 avatar circles with
    names + usage counts beside each.
  • CENTRE phone — Categories management. Shows a collapsible
    accordion list — visible rows include "Roof" (expanded, with
    small thumbnail squares + toggle switches in the on/brand-blue
    state), "Driveway", "Front Door" (collapsed rows). A "Custom
    categories" header at the bottom of the visible area with a
    small "+ Add" pill.
  • RIGHT phone — Projects sheet. A vertical list of project rows,
    each with a small 56×42 thumbnail of a different house, the
    project name (e.g. "401 Oak St", "Maple Ave", "Riverside Dr"),
    a generation count subtitle, and a small pencil-edit icon on the
    right. A "+ New" pill at the very top.
- Bottom 20% (below the blue band): a thin white footer area with
  three centred icon+label captions (laid out in a row, evenly
  spaced): a small bar-chart icon labelled "Usage", a stacked-tile
  icon labelled "Categories", a folder icon labelled "Projects".
  All icons in near-black, labels in muted grey, Geist Regular.

Stickers / decoration:
- A small star/sparkle sticker (4-pointed star) in brand blue
  positioned next to the centre phone's top-right corner, like
  highlighting a feature.
- Two thin curved white lines on the brand-blue band that look like
  abstract orbit / motion paths, suggesting the three phones are part
  of one connected system.

Editorial, feature-overview, distinct from every prior shot.`,
  },

  // ─────────────────────────────────────────────────────────────────
  // iPad variants — same content, different aspect ratio (3:4 portrait
  // instead of ~9:19.5). iPad needs its own compositions because just
  // upscaling the iPhone screenshots would either crop or stretch them
  // badly. Each iPad variant uses the wider canvas to either bring the
  // copy alongside the phone, or to stage more product alongside.
  // Output goes to docs/app-store-assets-output/ipad/.
  // ─────────────────────────────────────────────────────────────────

  // ── iPad 01. Hero — side-by-side: phone left, type right ──────────
  {
    key: "ipad-screenshot-1-hero",
    filename: "01-hero",
    description: "iPad Hero — phone left, type stack right (side-by-side)",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store-quality marketing screenshot for ${PRODUCT}
sized for the Apple App Store iPad 13" PORTRAIT slot.

Composition (SIDE-BY-SIDE — different from any iPhone shot, uses the
wider iPad canvas to put the copy alongside the device):
- Portrait orientation, EXACT canvas dimensions 2064×2752 pixels
  (Apple App Store iPad 12.9"/13" portrait spec). Aspect ratio 3:4.
- Background: flat solid pure white "#FFFFFF". NO gradient, NO glow.
- Top 5% centred: small near-black "#252525" wordmark "VISUALBUILD"
  in Geist Bold, all caps, generous letter-spacing, ~28pt.
- Below the wordmark (~9% from top), centred: a small brand-blue
  "#5558FF" pill chip with the text "NEW · 2026" in pure white
  Geist Bold all caps inside.
- LEFT half of the canvas (below the wordmark/chip zone): a single
  photoreal iPhone 15 Pro mockup, tilted 8° clockwise, centred
  vertically in the left column. Phone sits on a flat solid brand-blue
  "#5558FF" hard-edged disc that's ~110% of phone height. Soft drop
  shadow trailing at the tilt angle. Inside the phone screen: a
  before/after split — left half suburban two-storey house with worn
  dark asphalt roof, right half same house with new charcoal-black
  metal-tile roof. White divider down centre. Small white "BEFORE"
  pill in top-left of screen, small brand-blue "AFTER" pill in
  top-right.
- RIGHT half of the canvas (below the wordmark/chip zone):
  • Massive Geist Bold headline in near-black "#252525", left-aligned,
    very tight tracking (~ -2%), tight line-height (~0.95), wrapped
    to exactly 3 lines:
        Sell with
        a picture,
        not a pitch.
  • Just below: Geist Regular subhead in muted grey "#717171",
    left-aligned, ~32pt, wrap to 2 lines: "Photoreal before/after of
    the customer's house, attached to every quote."
  • Below that, a vertical stack of three small feature bullets — each
    a brand-blue dot followed by Geist Bold near-black text + Geist
    Regular grey context word. The three rows:
        "30-SECOND RESULTS"   Generate
        "ADDRESS LOOKUP"       Find by address
        "BRANDED PDFs"          Share & ship

ABSOLUTELY NO gradients, no glow, no second phone, no extra stickers.
Premium, modern, restrained.`,
  },

  // ── iPad 02. Result — phone centred with floating swatches ────────
  {
    key: "ipad-screenshot-2-result",
    filename: "02-result",
    description: "iPad Result — phone centred with floating material chips around it",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (CENTRED PHONE + FLOATING MATERIAL CHIPS — exploits the
wider iPad canvas to fan more chips around the device than the iPhone
version could):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- Background: flat warm off-white "#FAFAFA" uniform across the canvas.
- Top 18% area, centred: bold Geist headline in near-black "#252525",
  one line: "30 seconds. Done."
- Just below: Geist Regular subhead in muted grey "#717171", one line,
  centred: "Upload a photo, pick a material, send the visual."
- Middle 65%: a photoreal iPhone 15 Pro mockup, tilted 12° clockwise,
  perfectly centred horizontally. About 50% of canvas width. Flat
  brand-blue "#5558FF" hard-edged solid circle behind the phone (~110%
  of phone height in diameter, no glow). Subtle drop shadow.
- Inside the phone: side-by-side before/after of a beige stucco
  bungalow — left brown roof, right new charcoal-black metal-tile
  roof, brand-blue "AFTER" pill on the right.
- FIVE floating material swatch cards arranged around the phone
  (more than the iPhone version which only had 3), exploiting the
  extra horizontal real estate. Each card ~160×190 px: white
  background, hairline "#E5E5E5" border, rounded corners, small drop
  shadow, slight rotation (±5°). Each card shows a small material
  texture sample at the top and a label at the bottom:
    • upper-left of phone:  black asphalt shingle, "Black Asphalt"
    • upper-right of phone: warm red metal tile, "Red Metal Tile"
    • mid-left of phone:    grey concrete, "Concrete"
    • mid-right of phone:   tan brick paver, "Brick Pavers"
    • lower-left of phone:  natural stone, "Stone Pavers"
- Two thin curved brand-blue arrows annotating from "Black Asphalt"
  card and "Red Metal Tile" card toward the phone screen.
- Bottom 6% centred: small Geist Bold near-black caption "Pick any
  material. We render it on the customer's actual house."

NO gradients, no glow, no second phone. Premium, modern, well-filled.`,
  },

  // ── iPad 03. Address — phone centred on map background ────────────
  {
    key: "ipad-screenshot-3-address",
    filename: "03-address",
    description: "iPad Address lookup — phone on flat-design map, three Street View tiles below",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (MAP-BACKGROUND + STREET-VIEW STRIP — exploits the wider
canvas to show all three Street View candidate tiles in a big strip
below the phone):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- Background: a clean, abstract stylised flat-design map texture —
  pale grey streets and softer pale-blue blocks of buildings on an
  off-white base. A few road intersections accented in brand blue.
  Subtle and decorative; NOT a Google Maps screenshot. Flat,
  illustrated.
- Top 16% centred: bold Geist headline in near-black "#252525", one
  line: "No photo? Just the address."
- Just below: Geist Regular subhead in muted grey, one line, centred:
  "We pull Street View and pick the best angle automatically."
- Middle 45%: a single photoreal iPhone 15 Pro mockup centred,
  straight-on. Behind it: a flat white "#FFFFFF" rounded-rectangle
  card (~115% the size of the phone, hairline border) so the phone
  reads cleanly against the map.
- Inside the phone: search field at top with the text "1600
  Pennsylvania Avenue…"; below it a small autocomplete dropdown with
  3 suggestions.
- Bottom 28% of canvas: a LARGE 3-column horizontal strip of Street
  View candidate tiles (much bigger than the iPhone version): each
  tile ~580×640 px, rounded corners, hairline border, showing the
  same suburban house from Left / Front / Right angles. The Front
  tile is highlighted with a 4px brand-blue border. Below each tile,
  a small caption: "Left", "Front", "Right" in Geist Bold near-black.
- One brand-blue location pin sticker hovering to the upper-right of
  the phone, ~120×150 px, with a soft drop shadow and a dashed
  brand-blue line connecting it to the phone.

NO gradients, no glow. Map background should feel like flat
illustrated art, NOT a screenshot of a real map app.`,
  },

  // ── iPad 04. Custom prompt — split layout with bigger copy area ───
  {
    key: "ipad-screenshot-4-custom-prompt",
    filename: "04-custom-prompt",
    description: "iPad Custom prompt — diagonal split, phone right, sticky-note prompts left",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (DIAGONAL SPLIT — phone on right, sticky-note prompt
samples on left, larger and more breathing room than the iPhone
version):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- Background: pure white "#FFFFFF" on the left half, flat brand-blue
  "#5558FF" on the right half, divided by a HARD straight diagonal
  edge running from roughly the top-right area down to the bottom-left
  area. Sharp knife-cut seam — no fade, no gradient.
- Top 20% spanning the full width: huge headline "Any material. Any
  finish." in Geist Bold. The word "Any" reads in near-black on the
  white side and the word "material." crosses over onto the brand-blue
  side where it's in pure white. Headline straddles the diagonal seam.
- Just below the headline (still spanning width): Geist Regular subhead
  in near-black on the white side reading "Describe it — we render it."
- LEFT half of the canvas (below the title zone): four sticky-note
  style cards scattered freely, each containing an example prompt in
  handwritten-feel near-black text. Each sticker ~360×220 px, white
  background, soft drop shadow, rounded corners, slight rotation (±6°).
  Examples to use (four examples since iPad has more room):
    • "charcoal limestone with copper trim"
    • "reclaimed barn-wood siding"
    • "weathered terracotta tile"
    • "matte black metal with brushed aluminium accents"
  Plus one thin hand-drawn brand-blue arrow doodle from one of the
  notes pointing toward the phone's text input.
- RIGHT half / bottom 70%: a photoreal iPhone 15 Pro mockup, tilted
  ~6° counter-clockwise, partially extending off the right edge of the
  canvas (~10% bleed). Inside: the custom-prompt UI — multi-line text
  input at the top with the text "matte black metal roof with subtle
  weathering and slate-grey trim", below it a before/after of a
  craftsman house showing the prompt rendered as a new dark metal
  roof, brand-blue "Custom" pill badge on the after.

NO gradient between the white and brand-blue halves — knife edge only.
Editorial, distinctive.`,
  },

  // ── iPad 05. Share — phone with chat-bubble overlay ───────────────
  {
    key: "ipad-screenshot-5-share",
    filename: "05-share",
    description: "iPad Share — phone centred with iMessage chat bubbles around it",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (PHONE + CHAT OVERLAY — iPad version has more chat
bubbles arrayed around the phone since there's more room):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- Background: flat solid pale sage "#F4F7F5" uniform across the canvas.
- Top 18% centred: bold Geist headline in near-black, one line: "Ship
  with the quote."
- Just below: Geist Regular subhead in muted grey, one line, centred:
  "Branded PDF or shareable link, every time."
- Middle 65%: a single photoreal iPhone 15 Pro mockup, straight-on,
  centred horizontally. Inside the phone: the Download bottom-sheet
  rising from the bottom, partially obscuring a dimmed before/after
  dashboard behind it. The sheet has the title "Download" and two
  large tappable rows: "Save image" with subtext "JPG of the after
  photo to your Photos." and "Download PDF" with subtext "Branded
  before/after, A4 landscape — opens the share sheet."
- FOUR iMessage-style chat bubbles floating around the phone (more
  than the iPhone version's two — exploits the wider canvas):
    • Upper-left: light-grey received bubble, "Wow, that looks great!"
    • Upper-right: green sent bubble "#34C759", "Sending the PDF now 📎"
    • Lower-left: light-grey received bubble, "Can you do the
      driveway too?"
    • Lower-right: green sent bubble, "Already on it — give me 30s ✨"
  All bubbles rounded, soft drop shadows, slight rotation (±4°).
- A small white "PDF" file-icon sticker hovering near one of the
  bubbles, rounded rectangle with a folded corner, "PDF" label.

NO gradients, no glow. Conversational, distinctive.`,
  },

  // ── iPad 06. Power features — triptych, larger and richer ─────────
  {
    key: "ipad-screenshot-6-power",
    filename: "06-power-features",
    description: "iPad Power features — three larger fanned phones on brand band",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (THREE FANNED PHONES — iPad version makes the phones
larger and the icon footer richer):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- Background: pure white "#FFFFFF" with a thick flat brand-blue
  "#5558FF" horizontal band running across the centre third of the
  canvas (~35% of canvas height). Hard edges on the band, no fade.
- Top 18%: bold Geist headline in near-black, centred, wrap to 2
  lines: "Built for the whole crew."
- Just below: Geist Regular subhead in muted grey, one line: "Track
  usage, manage categories, and share every project."
- Centre band area: three iPhone 15 Pro mockups in a row, fanned —
  centre phone fully upright and slightly larger / closer; left phone
  tilted ~12° counter-clockwise and slightly behind; right phone
  tilted ~12° clockwise and slightly behind. Soft drop shadows.
- Phone screens (left → centre → right):
  • LEFT — Usage screen: big "47 / 150" stat, "generations this
    month" subtitle, brand-blue progress bar at ~30%, three avatar
    rows below with names + usage counts.
  • CENTRE — Categories management: collapsible accordion list with
    "Roof" expanded (thumbnail squares + toggle switches in the
    on/brand-blue state), other rows collapsed.
  • RIGHT — Projects sheet: vertical list of project rows with small
    thumbnails of houses, project names ("401 Oak St", "Maple Ave",
    "Riverside Dr"), generation counts, edit icons. "+ New" pill at
    the top.
- Bottom 18% (below the brand band): a row of FOUR centred icon+label
  captions evenly spaced (iPad has more room than iPhone's three):
    • bar-chart icon — "Usage" / "Monthly cap"
    • stacked-tile icon — "Categories" / "Built-in + custom"
    • folder icon — "Projects" / "Rename, share, delete"
    • person-group icon — "Team" / "Unlimited members"
  Icons near-black, primary labels Geist Bold near-black, secondary
  labels Geist Regular muted grey.

Decorative: one small brand-blue four-pointed star sticker next to the
centre phone's top-right; two thin curved white lines on the brand
band suggesting connection / orbit between the three phones.

NO gradients. Editorial, feature-overview, premium.`,
  },
];

async function generateOne(
  ai: GoogleGenAI,
  asset: Asset,
  variantSuffix: string,
): Promise<void> {
  const label = `${asset.filename}${variantSuffix}`;
  console.log(`▶ ${label}  ${asset.description}`);
  const start = Date.now();
  let res;
  try {
    res = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text: asset.prompt }] }],
    });
  } catch (err) {
    console.error(
      `  ✗ API error after ${((Date.now() - start) / 1000).toFixed(1)}s:`,
      err instanceof Error ? err.message : err,
    );
    return;
  }

  const parts = res.candidates?.[0]?.content?.parts ?? [];
  const img = parts.find((p) => p.inlineData?.data);
  const finish = res.candidates?.[0]?.finishReason ?? "?";
  if (!img?.inlineData?.data) {
    const text = parts
      .map((p) => p.text)
      .filter(Boolean)
      .join(" ")
      .slice(0, 200);
    console.error(
      `  ✗ no image returned · finish=${finish}${text ? ` · text="${text}"` : ""}`,
    );
    return;
  }

  const rawBytes = Buffer.from(img.inlineData.data, "base64");
  const dir = asset.outputSubdir
    ? resolve(OUTPUT_DIR, asset.outputSubdir)
    : OUTPUT_DIR;
  await mkdir(dir, { recursive: true });
  const path = resolve(dir, `${label}.png`);

  // Gemini's image model has a fixed native output resolution
  // (~704×1520 for portrait 9:19.5) regardless of what we ask for in the
  // prompt. For App Store screenshots Apple requires exact pixel sizes,
  // so resize to the asset's target dimensions via sharp's lanczos3
  // kernel before writing. Icon + splash skip this and keep the raw
  // Gemini output.
  let finalBytes: Buffer = rawBytes;
  let resizeNote = "";
  if (asset.resizeTo) {
    const meta = await sharp(rawBytes).metadata();
    finalBytes = await sharp(rawBytes)
      .resize(asset.resizeTo.width, asset.resizeTo.height, {
        kernel: "lanczos3",
        fit: "fill",
      })
      .png({ compressionLevel: 9, palette: false })
      .toBuffer();
    resizeNote = ` · resized ${meta.width ?? "?"}×${meta.height ?? "?"} → ${asset.resizeTo.width}×${asset.resizeTo.height}`;
  }
  await writeFile(path, finalBytes);
  console.log(
    `  ✓ ${((Date.now() - start) / 1000).toFixed(1)}s · ${(finalBytes.length / 1024).toFixed(0)} KB · ${path}${resizeNote}`,
  );
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("GEMINI_API_KEY missing from .env.local");
    process.exit(1);
  }

  const filtered = ONLY
    ? ASSETS.filter((a) => a.key.includes(ONLY) || a.filename.includes(ONLY))
    : ASSETS;

  if (filtered.length === 0) {
    console.error(`No assets match --only "${ONLY}".`);
    console.error(`Available keys: ${ASSETS.map((a) => a.key).join(", ")}`);
    process.exit(1);
  }

  await mkdir(OUTPUT_DIR, { recursive: true });
  const ai = new GoogleGenAI({ apiKey });

  console.log(`─ Generate store assets ──────────────────────────────`);
  console.log(`Model:    ${MODEL}`);
  console.log(`Output:   ${OUTPUT_DIR}`);
  console.log(`Assets:   ${filtered.length}`);
  console.log(`Variants: ${VARIANTS} per asset`);
  console.log("");

  for (const asset of filtered) {
    for (let v = 1; v <= VARIANTS; v++) {
      const suffix = VARIANTS === 1 ? "" : `-v${v}`;
      await generateOne(ai, asset, suffix);
      // Polite gap between calls.
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  console.log("\nDone. Open docs/app-store-assets-output/ to review.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
