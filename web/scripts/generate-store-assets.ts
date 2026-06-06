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
  one line: "Photoreal before/after — inside and out, on every quote."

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
      "21 CATEGORIES"   "INSIDE & OUT"   "30-SEC RESULTS"
  Below each label (smaller, Geist Regular, ~11pt, muted grey
  "#717171"): a short context word — respectively "Exterior + interior",
  "Kitchens to roofs", "Generate". The footer reads as a clean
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
    key: "screenshot-2-interiors",
    filename: "04-screenshot-2-interiors",
    description: "Screenshot 2 — Interiors (kitchen before/after, interior material swatches)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (INTERIOR SPOTLIGHT — light and airy; shows VisualBuild now
works INSIDE the home, not just the exterior):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- LIGHT THEME: background is flat pure white "#FFFFFF", a single uniform
  colour across the whole canvas. NO gradient, NO glow, NO spotlight, NO
  dark areas.
- Top 8%, centred: a small flat brand-blue "#5558FF" pill chip with
  pure-white Geist Bold all-caps text "NEW · INTERIORS".
- Top 12–30%: massive editorial headline in near-black "#252525", Geist
  Bold, very tight tracking (~ -2%), tight line-height (~0.95), centred,
  wrapped to exactly 2 lines:
      Now inside,
      too.
- Just below (around 32% from top): subhead in muted grey "#717171",
  Geist Regular, ~28pt, centred, one line: "Kitchens, floors, walls —
  not just the outside."
- Middle / lower 60%: a LARGE photoreal iPhone 15 Pro mockup tilted ~10
  degrees clockwise (slight 3D rotation, not flat), centred. It sits on
  a flat solid brand-blue "#5558FF" hard-edged disc (~105% of the phone
  height, sharp edge, NO glow / NO fade). Subtle drop shadow following
  the tilt angle.
- Inside the phone screen: a photoreal before/after of a KITCHEN
  interior. LEFT half: a dated kitchen with worn honey-oak cabinets and
  old speckled laminate countertops. RIGHT half: the SAME kitchen, same
  camera angle, transformed with crisp matte-white shaker cabinets and
  white marble-look quartz countertops. Thin pure-white vertical divider
  down the centre. Small white "BEFORE" pill badge top-left of the
  screen, small brand-blue "AFTER" pill badge top-right.

Stickers / decoration:
- THREE floating interior material swatch cards around the phone, each
  ~120×140 px, white background, hairline "#E5E5E5" border, rounded
  corners, small drop shadow, slight rotation (±5°). Each shows a small
  photoreal material sample at the top and a Geist Bold near-black label
  at the bottom:
    • upper-left of phone:  pale oak plank flooring, label "Oak Floor"
    • mid-right of phone:   white quartz with soft grey veining, "Quartz"
    • lower-left of phone:  warm grey shaker cabinet door, "Shaker Cabinet"
- A thin curved brand-blue annotation arrow from the "Shaker Cabinet"
  card pointing toward the phone screen.

ABSOLUTELY NO gradients, no glow, no dark background — keep it bright and
white. Premium, clean, clearly an interior shot distinct from the
exterior screenshots.`,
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
    key: "screenshot-4-enhance",
    filename: "06-screenshot-4-enhance",
    description: "Screenshot 4 — Enhance (soft/grainy → sharp before/after, Enhance button)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (ENHANCE — shows the new tool that sharpens a soft, low-res,
or grainy photo into a crisp one before generating):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- LIGHT THEME: background is flat warm off-white "#FAFAFA", a single
  uniform colour across the whole canvas. NO gradient, NO glow, NO dark
  areas.
- Top 8%, centred: a small flat brand-blue "#5558FF" pill chip with
  pure-white Geist Bold all-caps text "NEW · ENHANCE".
- Top 12–28%: massive Geist Bold near-black "#252525" headline, very
  tight tracking, tight line-height, centred, wrapped to exactly 2 lines:
      Rough photo?
      Fixed.
- Just below (around 30% from top): subhead in muted grey "#717171",
  Geist Regular, ~28pt, centred, one line: "Enhance sharpens soft,
  blurry, or grainy shots first."
- Middle / lower 60%: a LARGE photoreal iPhone 15 Pro mockup, straight-on,
  centred, sitting on a flat white "#FFFFFF" hard-edged rounded card
  (~110% of the phone size, hairline "#E5E5E5" border, NO glow). Subtle
  drop shadow.
- Inside the phone screen: a before/after of the SAME house-exterior
  photo. LEFT half is visibly SOFT — blurry, low-resolution, slightly
  grainy and dim, clearly a bad phone snapshot. RIGHT half is the SAME
  framing but razor-sharp, crisp, clean and well-exposed. Thin pure-white
  vertical divider down the centre. Small grey "BLURRY" pill badge
  top-left of the screen, small brand-blue "ENHANCED" pill badge
  top-right. Directly below the image inside the phone: a prominent
  full-width brand-blue button with pure-white Geist Bold text "Enhance"
  and a small white sparkle / magic-wand icon to the left of the label.

Stickers / decoration:
- A single magnifier-glass sticker (thin near-black outline, white fill
  lens, soft drop shadow), ~90×90 px, hovering over the seam between the
  blurry and sharp halves, visually "revealing" the sharp side. No other
  stickers.

ABSOLUTELY NO gradients, no glow, no dark background — bright and light.
The before/after contrast must clearly read as SOFT → SHARP. Premium,
crisp, distinct from the other shots.`,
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

  // ── 08. Category breadth — 21 categories grid, inside & out ───────
  {
    key: "screenshot-6-categories",
    filename: "08-screenshot-6-categories",
    description: "Screenshot 6 — Category breadth (white tile grid, exterior + interior, custom prompt)",
    resizeTo: APP_STORE_SCREENSHOT,
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT}.

Composition (CATEGORY GRID — shows the breadth: 21 built-in categories
across exterior, outdoor AND interior, plus custom prompt):
- Portrait orientation, EXACT canvas dimensions 1284×2778 pixels
  (Apple App Store iPhone 6.5"/6.7" screenshot spec — must be these
  exact pixels, no cropping). Aspect ratio is ~9:19.5.
- LIGHT THEME: background is flat pure white "#FFFFFF", a single uniform
  colour across the whole canvas. NO gradient, NO glow, NO dark band, NO
  dark areas.
- Top 9%, centred: a small flat brand-blue "#5558FF" pill chip with
  pure-white Geist Bold all-caps text "21 CATEGORIES".
- Top 13–30%: massive Geist Bold near-black "#252525" headline, very
  tight tracking, tight line-height, centred, wrapped to exactly 2 lines:
      The whole
      house.
- Just below (around 32% from top): subhead in muted grey "#717171",
  Geist Regular, ~28pt, centred, one line: "Exterior, outdoor and
  interior — inside and out."
- Middle 36–86%: a clean 3-column × 4-row grid of rounded "category
  tiles" (12 tiles visible), evenly spaced with generous gutters. Each
  tile is a white card with a hairline "#E5E5E5" border, rounded 18px
  corners, a small photoreal MATERIAL thumbnail filling the top ~70% of
  the tile, and a Geist Bold near-black label band across the bottom.
  Use a mix of exterior + interior to show range. Tiles by row:
      Row 1: "Roof", "Siding", "Front Door"
      Row 2: "Driveway", "Deck", "Pool"
      Row 3: "Flooring", "Kitchen Cabinets", "Countertops"
      Row 4: "Interior Walls", "Stairs", "Carpet"
  The six INTERIOR tiles (rows 3 and 4) each carry a tiny flat brand-blue
  "INTERIOR" corner tag in the top-left of the thumbnail to highlight the
  new additions.
- Bottom ~9%: a single centred full-width pill button with a WHITE fill,
  a 2px brand-blue "#5558FF" border, and brand-blue Geist Bold text
  reading "+ Custom Prompt — describe anything else".

ABSOLUTELY NO gradients, no glow, no dark background. The grid must look
like a real, premium category picker. Bright, light, confident — clearly
communicates wide coverage from roofs to kitchens.`,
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
    the customer's house — inside and out, on every quote."
  • Below that, a vertical stack of three small feature bullets — each
    a brand-blue dot followed by Geist Bold near-black text + Geist
    Regular grey context word. The three rows:
        "21 CATEGORIES"        Exterior + interior
        "INSIDE & OUT"          Kitchens to roofs
        "30-SECOND RESULTS"   Generate

ABSOLUTELY NO gradients, no glow, no second phone, no extra stickers.
Premium, modern, restrained.`,
  },

  // ── iPad 02. Interiors — kitchen before/after + interior swatches ─
  {
    key: "ipad-screenshot-2-interiors",
    filename: "02-interiors",
    description: "iPad Interiors — kitchen before/after, interior material chips around phone",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (INTERIOR SPOTLIGHT — exploits the wider iPad canvas to fan
more interior material chips around the device; shows VisualBuild now
works INSIDE the home):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- LIGHT THEME: background flat pure white "#FFFFFF", uniform across the
  canvas. NO gradient, NO glow, NO dark areas.
- Top 11% area, centred: a small flat brand-blue "#5558FF" pill chip
  with pure-white Geist Bold all-caps text "NEW · INTERIORS", and below
  it a bold Geist headline in near-black "#252525", one line: "Now
  inside, too."
- Just below: Geist Regular subhead in muted grey "#717171", one line,
  centred: "Kitchens, floors, walls — not just the outside."
- Middle 60%: a photoreal iPhone 15 Pro mockup, tilted 10° clockwise,
  perfectly centred horizontally, about 50% of canvas width. Flat
  brand-blue "#5558FF" hard-edged solid disc behind the phone (~105% of
  phone height, no glow). Subtle drop shadow.
- Inside the phone: a before/after of a KITCHEN interior — LEFT half a
  dated kitchen with worn honey-oak cabinets and old laminate counters;
  RIGHT half the SAME kitchen transformed with matte-white shaker
  cabinets and white marble-look quartz countertops. White divider down
  the centre, white "BEFORE" pill top-left, brand-blue "AFTER" pill
  top-right.
- FIVE floating interior material swatch cards arranged around the phone
  (more than the iPhone version's three), exploiting the extra
  horizontal real estate. Each card ~160×190 px: white background,
  hairline "#E5E5E5" border, rounded corners, small drop shadow, slight
  rotation (±5°). Each shows a small material sample at the top and a
  label at the bottom:
    • upper-left of phone:  pale oak plank flooring, "Oak Floor"
    • upper-right of phone: white quartz with grey veining, "Quartz"
    • mid-left of phone:    warm grey shaker cabinet door, "Shaker"
    • mid-right of phone:   soft sage painted wall, "Wall Colour"
    • lower-left of phone:  beige plush carpet, "Carpet"
- Two thin curved brand-blue arrows annotating from the "Shaker" card
  and the "Quartz" card toward the phone screen.
- Bottom 6% centred: small Geist Bold near-black caption "Now 21
  categories — inside and out, on the customer's actual home."

NO gradients, no glow, no dark background, no second phone. Bright,
light, premium and well-filled.`,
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

  // ── iPad 04. Enhance — soft → sharp before/after, big copy area ───
  {
    key: "ipad-screenshot-4-enhance",
    filename: "04-enhance",
    description: "iPad Enhance — soft/grainy → sharp before/after with Enhance button",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (ENHANCE — shows the new tool that sharpens a soft, low-res,
or grainy photo into a crisp one before generating; uses the wider iPad
canvas to make the soft→sharp contrast big and obvious):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- LIGHT THEME: background flat warm off-white "#FAFAFA", uniform across
  the canvas. NO gradient, NO glow, NO dark areas.
- Top 12% area, centred: a small flat brand-blue "#5558FF" pill chip
  with pure-white Geist Bold all-caps text "NEW · ENHANCE", and below it
  a huge Geist Bold near-black "#252525" headline, one line: "Rough
  photo? Fixed."
- Just below: Geist Regular subhead in muted grey "#717171", one line,
  centred: "Enhance sharpens soft, blurry, or grainy shots first."
- Middle 60%: a photoreal iPhone 15 Pro mockup, straight-on, centred
  horizontally, about 50% of canvas width, sitting on a flat white
  "#FFFFFF" hard-edged rounded card (~110% of phone, hairline "#E5E5E5"
  border, no glow). Subtle drop shadow.
- Inside the phone: a before/after of the SAME house-exterior photo —
  LEFT half visibly SOFT, blurry, low-resolution, grainy and dim; RIGHT
  half the SAME framing but razor-sharp, crisp and well-exposed. White
  divider down the centre, grey "BLURRY" pill top-left, brand-blue
  "ENHANCED" pill top-right. Below the image inside the phone: a
  prominent full-width brand-blue button with pure-white Geist Bold text
  "Enhance" and a small white sparkle / magic-wand icon.
- To the LEFT of the phone, a vertical stack of three small white cards
  (each ~360×140 px, hairline border, rounded corners, soft shadow),
  each pairing a tiny icon with a Geist Bold near-black label + grey
  subtext: "Sharper detail / recovers soft edges", "Less grain / cleans
  noise", "Better light / fixes dim photos".
- A large magnifier-glass sticker (thin near-black outline, white lens,
  soft drop shadow), ~150×150 px, hovering over the seam between the
  blurry and sharp halves, visually "revealing" the sharp side.

NO gradients, no glow, no dark background. The before/after must clearly
read as SOFT → SHARP. Editorial, distinctive, bright and light.`,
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

  // ── iPad 06. Category breadth — big tile grid, inside & out ───────
  {
    key: "ipad-screenshot-6-categories",
    filename: "06-categories",
    description: "iPad Category breadth — big white tile grid, exterior + interior, custom prompt",
    resizeTo: IPAD_SCREENSHOT,
    outputSubdir: "ipad",
    prompt: `${THEME}

Create a polished App Store marketing screenshot for ${PRODUCT} sized
for the Apple App Store iPad 13" PORTRAIT slot.

Composition (CATEGORY GRID — uses the wider iPad canvas for a bigger,
richer grid showing the breadth: 21 built-in categories across exterior,
outdoor AND interior, plus custom prompt):
- Portrait, EXACT 2064×2752 px (iPad 12.9"/13" spec, 3:4 aspect).
- LIGHT THEME: background flat pure white "#FFFFFF", uniform across the
  canvas. NO gradient, NO glow, NO dark band, NO dark areas.
- Top 9%, centred: a small flat brand-blue "#5558FF" pill chip with
  pure-white Geist Bold all-caps text "21 CATEGORIES", and below it a
  bold Geist headline in near-black "#252525", one line: "The whole
  house."
- Just below: Geist Regular subhead in muted grey "#717171", one line,
  centred: "Exterior, outdoor and interior — inside and out."
- Middle 14–86%: a clean 4-column × 4-row grid of rounded "category
  tiles" (16 tiles visible), evenly spaced with generous gutters. Each
  tile is a white card with a hairline "#E5E5E5" border, rounded 20px
  corners, a small photoreal MATERIAL thumbnail filling the top ~70% of
  the tile, and a Geist Bold near-black label band across the bottom.
  Tiles by row (mix exterior + interior to show range):
      Row 1: "Roof", "Siding", "Windows", "Front Door"
      Row 2: "Driveway", "Walkway", "Deck", "Pool"
      Row 3: "Landscaping", "Fence", "Patio", "Garage Door"
      Row 4: "Flooring", "Kitchen Cabinets", "Countertops", "Stairs"
  The four INTERIOR tiles in Row 4 each carry a tiny flat brand-blue
  "INTERIOR" corner tag in the top-left of the thumbnail to highlight the
  new additions.
- Bottom ~8%: a single centred pill button (about 60% canvas width) with
  a WHITE fill, a 2px brand-blue "#5558FF" border, and brand-blue Geist
  Bold text reading "+ Custom Prompt — describe anything else".

NO gradients, no glow, no dark background. The grid must look like a
real, premium category picker. Bright, light, confident — clearly
communicates wide coverage from roofs to kitchens.`,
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
