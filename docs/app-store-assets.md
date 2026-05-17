# App Store assets — what to make + how to generate

Everything you need to upload to App Store Connect + bundle into the
`mobile/assets/images/` folder, with ready-to-paste Gemini image-generation
prompts.

> Brand reference: primary color **`#5558FF`** (vivid blue-violet,
> `oklch(0.58 0.19 252)`). Tone: clean, modern, contractor-facing. Avoid
> stock-illustration vibes — favour photoreal where possible.

---

## Quick reference (one-row summary)

| # | Asset | Dimensions | Where it lives | Required? |
| --- | --- | --- | --- | --- |
| 1 | App icon | 1024×1024 PNG (sRGB, no alpha, no rounded corners) | `mobile/assets/images/icon.png` | yes |
| 2 | Splash icon | 512×512 PNG (transparent) | `mobile/assets/images/splash-icon.png` | yes |
| 3 | Favicon | 48×48 PNG | `mobile/assets/images/favicon.png` | nice-to-have |
| 4 | iPhone 6.9" screenshots | 1320×2868 px | App Store Connect upload | yes — 3 minimum |
| 5 | iPhone 6.5" screenshots | 1242×2688 px | App Store Connect upload | yes — 3 minimum (Apple auto-derives from 6.9" if you set "Use as Default") |
| 6 | iPhone 5.5" screenshots | 1242×2208 px | App Store Connect upload | required only if you support iPhone 8 Plus / older |
| 7 | App preview video | 1080×1920 portrait, ≤30s | App Store Connect upload | optional |

Apple as of 2026 lets you upload **just the 6.9" set** and reuse it
across smaller sizes — that's the path of least resistance.

---

## 1. App icon (`mobile/assets/images/icon.png`)

**Spec**: 1024×1024 PNG, sRGB, **no transparency, no rounded corners**
(iOS applies a rounded mask automatically — a square icon with hard
corners will look right after the mask).

**What to show**: a bold, simple mark that reads at 16×16 (the favicon
size) as well as 1024×1024. Use the brand blue as the background or as
the mark itself, not both. No text — app icons with words don't scan.

### Gemini prompt

> Generate a flat, modern app icon for a mobile app called VisualBuild.
> The app helps contractors visualize home renovations from a photo.
> Square 1024×1024 canvas with no transparency. Solid background in
> vivid blue-violet `#5558FF`. Centred white geometric icon ~60% of the
> canvas: a stylised house silhouette with a single bold transformation
> arrow or sparkle accent suggesting "before → after." Hard square
> corners (iOS will mask them). Minimalist, no gradients, no shadow,
> no text, no photorealism, no rounded corners.

Generate 4-6 variants and pick the one that's most recognisable at
16×16. If you have an existing `logo.png`, you can also do:

> Take this logo and place it centred at ~55% of a square 1024×1024
> canvas with a solid `#5558FF` background. No transparency, no rounded
> corners, no text. Output PNG.

---

## 2. Splash screen icon (`mobile/assets/images/splash-icon.png`)

**Spec**: 512×512 PNG, **transparent background**. The Expo splash
plugin draws this at 200pt centred on a white screen (light mode) /
black screen (dark mode).

**What to show**: the same mark as the app icon, monochrome white (or
in `#5558FF`), no enclosing shape — it sits on the splash backdrop.

### Gemini prompt

> Generate the same VisualBuild app icon mark as a 512×512 PNG with a
> fully transparent background. Just the centred icon — no enclosing
> square, no background fill, no shadow. Solid white version (one file)
> and a separate `#5558FF` version. Output transparent PNGs.

---

## 3. Favicon (`mobile/assets/images/favicon.png`)

**Spec**: 48×48 PNG. Only matters for the web build's browser tab; you
can also reuse the App icon resized.

### Gemini prompt

Same as the App icon but at 48×48 and pre-rasterised. Easier: open the
1024×1024 in Preview / Figma → export as 48×48 PNG. No need for a
separate generation.

---

## 4. App Store screenshots — the storytelling part

**This is the most important visual content.** When a customer browses
the App Store, your icon gets a tap; your screenshots get the install.
You upload **3-5 images per device size**.

Two paths, pick one:

- **Path A — real device screenshots** (fastest): plug an iPhone into
  your Mac, run the production build via TestFlight, take screenshots
  in the app, optionally overlay a tagline.
- **Path B — designed marketing screenshots** (better conversion): mock
  up each screen with a phone-frame illustration + the app UI inside +
  a tagline + brand color background. Generate with Gemini.

Below I cover both, plus the 5-screen narrative to follow either way.

### The 5-screen narrative

Each screenshot should tell one sentence of the value story. The order
shows in the App Store from left to right; the **first two** are most
important since they show in search results.

| # | Screen | One-line value |
| --- | --- | --- |
| 1 | Homepage / before-after hero | "Sell with a picture, not a pitch." |
| 2 | Dashboard with a generation result | "Photo in. Branded before/after out — in 30 seconds." |
| 3 | Address lookup → Street View candidates | "No photo? Type the address. We pull Street View." |
| 4 | Custom prompt or custom material | "Match your customer's exact ask — any material, any finish." |
| 5 | Share / download menu | "Send the visual with the quote. PDF or link." |

### Path A — real device screenshots

1. Plug an iPhone 15 Pro Max (or any 6.9" model) into your Mac.
2. Run the production build via TestFlight.
3. Open each of the 5 screens above.
4. Press Volume Up + Side button to take a screenshot.
5. AirDrop to your Mac.
6. Optional: drop them into a Figma file with a tagline overlay and the
   brand-color background.

That's 30 minutes of work. Done.

### Path B — designed marketing screenshots (Gemini)

For each of the 5 screens above, use a prompt like:

> Generate a portrait App Store screenshot, 1320×2868 px. Background:
> solid `#5558FF` with a subtle gradient lightening toward the top.
> Top 40% of canvas: large, bold sans-serif headline in white reading
> `<TAGLINE>` (max 6 words, wrap to 2 lines, centred). Below the
> headline, a smaller subhead in white at 60% opacity reading
> `<SUBHEAD>` (≤12 words). Bottom 55% of canvas: a single iPhone 15 Pro
> mockup, perfectly centred, viewed straight-on. Inside the iPhone
> screen, show `<SCREEN DESCRIPTION>`. Photoreal phone, soft drop
> shadow under it. No app icons, no notifications bar embellishment.

Plug in per-screen values:

**Screen 1 — Hero**
- TAGLINE: `Sell with a picture, not a pitch.`
- SUBHEAD: `Before/after of the customer's actual house, attached to every quote.`
- SCREEN: a clean home-renovation before/after split image filling the phone screen.

**Screen 2 — Dashboard result**
- TAGLINE: `30 seconds. Done.`
- SUBHEAD: `Upload a photo, pick a material, send the visual.`
- SCREEN: split-pane before/after of a suburban house with a new dark
  metal roof. UI chrome shows a header reading "Project" and a row of
  small material thumbnails at the bottom.

**Screen 3 — Address lookup**
- TAGLINE: `No photo? Just the address.`
- SUBHEAD: `We pull Street View and pick the best angle.`
- SCREEN: an autocomplete dropdown above three Street View candidate
  tiles (left/front/right angles of a house).

**Screen 4 — Custom prompt**
- TAGLINE: `Any material. Any finish.`
- SUBHEAD: `Describe it — we render it.`
- SCREEN: a text-input area showing the words "matte black metal roof
  with subtle weathering" with the corresponding generated result
  underneath.

**Screen 5 — Share / download**
- TAGLINE: `Ship with the quote.`
- SUBHEAD: `Branded PDF or shareable link, every time.`
- SCREEN: a download sheet with "Save image" and "Download PDF" options,
  brand-blue accents.

### A tip for designed screenshots

Gemini's image-generation models are very good at rendering phone
mockups + simple typography but **bad at faithfully reproducing your
exact app UI** inside the phone frame. Workflow that works:

1. Generate the screenshot background + headline + phone mockup +
   placeholder UI with Gemini.
2. In Figma / Photoshop, paste your **real** TestFlight screenshot into
   the phone screen area, scaled to fit.

This gets you brand-consistent marketing graphics where the actual UI
visible in the phone is correct.

---

## 5. App preview video (optional, ≤30s)

App Store Connect accepts 1080×1920 portrait MP4, max 30s. Skip it for
v1.0 — screenshots are enough. If you want one later: screen-record a
30s flow of "open app → enter address → pick angle → generate →
share" on a real device.

---

## Generation tips for Gemini specifically

- Gemini's image-edit endpoint takes an input image + a prompt; for
  pure text-to-image (no reference), use the same endpoint with a
  text-only prompt.
- For app icon variants, generate 4-6 at a time by appending
  "Provide 4 variations" — saves tokens.
- For screenshots, generate at the target aspect ratio (9:19.5 for
  modern iPhones) to avoid awkward upscaling.
- If the brand colour comes out slightly off (Gemini sometimes drifts
  to safer blues), specify the exact hex twice in the prompt
  ("background `#5558FF` (vivid blue-violet)").
- For phone mockups, specify "iPhone 15 Pro" — generic "smartphone"
  prompts tend to look dated.

---

## Final upload order

1. Drop `icon.png`, `splash-icon.png`, `favicon.png` into
   `mobile/assets/images/`, commit, and `eas build` once. Your TestFlight
   build now has real branding.
2. Take TestFlight screenshots (Path A) **or** generate marketing
   graphics (Path B) for each of the 5 screens.
3. App Store Connect → App Store → Media → drag in the 6.9" iPhone
   screenshots. Check "Use as Default" so Apple derives the smaller
   sizes for you.
4. Fill in description + keywords (separate task — see
   `mobile-shipping-guide.md` §8).
5. Submit for review.

---

## Existing assets you can reuse

| Existing | Reuse for |
| --- | --- |
| `web/public/logo.png` (358×279) | Source for the app icon mark — feed into Gemini |
| `web/public/cleanup/{before,after}Cleanup.png` | Background for marketing Screen 2 |
| `web/public/customPrompt/{before,after}Custom.png` | Background for marketing Screen 4 |
| `web/public/demo/original.jpg` + `roof-asphalt-black.jpg` | Source for "real" before/after in Screen 1 |
| `web/public/og.jpg` (1200×630) | Existing social-share image — can be reframed into a screenshot background |
