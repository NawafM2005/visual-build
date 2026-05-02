# CLAUDE.md — AI Home Transformation Tool (MVP)

## Project overview
A web app where contractors upload a photo of a customer's house, pick an upgrade (e.g. "charcoal asphalt roof", "brick paver driveway"), and see an AI-generated "after" photo. MVP scope is intentionally tiny: **no auth, no database, no payments.** Just upload → pick → generate → display.

## Tech stack
- **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui**
- **Gemini 2.5 Flash Image** ("Nano Banana") via `@google/genai` for image editing
- **Local filesystem** for reference images (committed to repo)
- **In-memory / browser state** for user uploads (no persistence yet)
- Deployed nowhere yet — pure local dev

## How the AI works (read this before Stage 3)
The model takes the user's house photo + a reference image of the desired material + a text prompt. It edits the house photo to apply the material from the reference. Reference images live in `reference-images/<category>/<option-id>/sample.jpg` and act as visual context for the model.

Prompt template (tune during Stage 3):
```
You are editing a photograph of a house. Replace ONLY the {category} 
with the material/style shown in the second image. Match the lighting, 
perspective, and shadows of the original house photo. Preserve every 
other element of the house exactly — walls, windows, landscaping, sky, 
people, vehicles. Output a photorealistic result.
```

## How to use this file
You are Claude Code. Execute **one stage at a time.** After finishing a stage:
1. Self-check against the stage's "Done when" criteria.
2. Update the **Current stage** line below.
3. **Stop and wait** for the user to say "next stage" before starting the following one.
4. If a stage's acceptance check fails, fix it before marking complete.

Never skip ahead. Never combine stages. If you hit a blocker, stop and ask.

## Current stage
**Stage 10 — Complete. Brand theme, 3 new categories, DashboardConfigurator redesign shipped. Admin tooling (Stage 9 per CLAUDE-NEW.md) also complete: /admin panel with create-business + add-employee forms and businesses stats table, gated by ADMIN_EMAIL env var.**

---

## Stage 1 — Scaffold the project

**Goal:** A running Next.js app with the right deps and folder structure, nothing else.

**Tasks:**
1. `npx create-next-app@latest .` with: TypeScript ✅, Tailwind ✅, App Router ✅, ESLint ✅, `src/` directory ✅, import alias `@/*` ✅.
2. Initialize shadcn/ui: `npx shadcn@latest init` (default preferences, neutral base color).
3. Install: `npm i @google/genai`
4. Create `.env.local` with `GEMINI_API_KEY=` (leave blank, user will fill).
5. Add `.env.local` to `.gitignore` (should already be there).
6. Create top-level folders:
   ```
   reference-images/   ← reference materials (Stage 2 fills this)
   src/lib/            ← shared utilities
   src/components/     ← UI components
   src/app/            ← routes (already exists)
   public/demo/        ← static homepage demo images (Stage 5)
   ```
7. Create empty placeholder files: `src/lib/categories.ts`, `src/lib/gemini.ts`.

**Done when:**
- `npm run dev` starts cleanly on `localhost:3000` and shows the default Next.js page.
- `tsc --noEmit` passes with no errors.
- All folders above exist.

---

## Stage 2 — Reference image system

**Goal:** A type-safe config that maps categories → options → reference image paths. Drives the entire UI.

**Tasks:**
1. Build out `reference-images/` with this structure (use placeholder images for now — single-color JPEGs are fine, user will swap real ones in later):
   ```
   reference-images/
     roof/
       asphalt-charcoal/sample.jpg
       asphalt-black/sample.jpg
       asphalt-brown/sample.jpg
       metal-standing-seam-grey/sample.jpg
       clay-tile-terracotta/sample.jpg
     driveway/
       asphalt-black/sample.jpg
       concrete-grey/sample.jpg
       pavers-brick-red/sample.jpg
       pavers-grey-stone/sample.jpg
   ```
   Generate placeholders programmatically with `sharp` if needed (solid color + label text). Don't commit binary nonsense.

2. Create `src/lib/categories.ts` exporting:
   ```ts
   export type CategoryId = "roof" | "driveway";
   export type Option = {
     id: string;            // e.g. "asphalt-charcoal"
     label: string;         // e.g. "Charcoal Asphalt Shingles"
     referencePath: string; // e.g. "reference-images/roof/asphalt-charcoal/sample.jpg"
     promptHint: string;    // e.g. "dark grey architectural asphalt shingles"
   };
   export type Category = {
     id: CategoryId;
     label: string;         // e.g. "Roof"
     options: Option[];
   };
   export const CATEGORIES: Category[] = [ /* ...filled in... */ ];
   ```
   The `promptHint` is critical — it's the text snippet that goes into the Gemini prompt alongside the reference image. Write good ones.

3. Add a small helper `getOption(categoryId, optionId): Option | null`.

**Done when:**
- `CATEGORIES` exports valid data for at least 5 roof options and 4 driveway options.
- Every `referencePath` points to a real file on disk.
- TypeScript types are strict — no `any`, no `string` where an ID type should be.

---

## Stage 3 — Gemini integration (CLI test first, no UI)

**Goal:** A server-side function that takes a user image + category + option ID and returns an edited image. **Validated via a CLI script before any UI work.**

**Tasks:**
1. Verify the current Gemini image-editing model name in the official docs at the time of building — model strings change. As of last known good info the model was `gemini-2.5-flash-image-preview`, but **confirm before using.** If the user's API key works on a different image-editing model name, use that.

2. Create `src/lib/gemini.ts` exporting `generateEdit({ userImageBuffer, mimeType, categoryId, optionId }): Promise<{ imageBuffer: Buffer; mimeType: string }>`.
   - Loads the reference image from disk using `fs/promises`.
   - Converts both images to base64 inline data parts.
   - Sends a `generateContent` call with: text prompt + user image + reference image.
   - Extracts the image from the response's content parts.
   - Returns the raw bytes.

3. Build the prompt using the template above + the option's `promptHint`. Example:
   > "You are editing a photograph of a house. Replace ONLY the roof with **dark grey architectural asphalt shingles** as shown in the second image. Match the lighting..."

4. Create `scripts/test-edit.ts`:
   - Reads a hardcoded test image from `scripts/test-house.jpg` (user provides).
   - Calls `generateEdit` for each combination of (roof, asphalt-charcoal), (roof, metal-standing-seam-grey), (driveway, pavers-brick-red).
   - Writes outputs to `scripts/output/` as `<category>-<option>.jpg`.
   - Logs latency and any errors.
5. Add an npm script: `"test:edit": "tsx scripts/test-edit.ts"`. Install `tsx` as a dev dep.

**Done when:**
- `npm run test:edit` runs without errors (assuming `GEMINI_API_KEY` is set and `scripts/test-house.jpg` exists).
- Three output images appear in `scripts/output/`.
- The user can visually confirm the outputs look reasonable. **Pause here for user feedback before Stage 4** — if results are bad, prompt tuning or model choice happens here, not later.

---

## Stage 4 — Dashboard UI (the core deliverable)

**Goal:** Tesla-style configurator at `/dashboard`. Upload a photo, pick a category + option, hit generate, see before/after.

**Layout:**
- **Desktop:** image takes left ~65%, configurator panel right ~35%.
- **Mobile:** image on top, configurator below as a stacked panel; sticky "Generate" CTA at bottom.

**Tasks:**
1. Create `src/app/dashboard/page.tsx` as a client component (or split: server shell + client interactive parts).

2. Components in `src/components/`:
   - `ImageUploader.tsx` — drag-drop + tap-to-select, accepts JPEG/PNG, max ~10MB. Stores file as `File` + object URL in parent state.
   - `HouseViewer.tsx` — shows the current image. When an "after" image exists, renders a before/after comparison slider. Use `react-compare-slider` (`npm i react-compare-slider`) or build a minimal one with a draggable divider.
   - `Configurator.tsx` — the right panel. Tabs at top for categories (Roof / Driveway). Below, a vertical list of option cards (thumbnail from `referencePath` + label). Selected card has a highlighted border (Tesla-style: thin colored outline + subtle shadow).
   - `GenerateButton.tsx` — primary CTA, disabled unless (image uploaded AND option selected). Shows spinner during generation.

3. Create the API route `src/app/api/generate/route.ts`:
   - Accepts `multipart/form-data` with the user image + `categoryId` + `optionId` form fields.
   - Calls `generateEdit` from `src/lib/gemini.ts`.
   - Returns the generated image as `image/jpeg` directly (no need for storage in MVP — the client holds it as a blob URL).

4. Wire dashboard state:
   - `originalImage: File | null`
   - `originalUrl: string | null` (object URL)
   - `selectedCategory: CategoryId`
   - `selectedOption: string | null`
   - `generatedUrl: string | null`
   - `isGenerating: boolean`
   - `error: string | null`

5. On Generate:
   - POST FormData to `/api/generate`.
   - Convert response to blob → object URL → store in `generatedUrl`.
   - On error, show inline error message above the button.

6. Add a "Try another style" button next to the result that keeps the original image but clears the generated one.

7. Add a "Download" button that triggers a download of the generated image.

**Done when:**
- User can land on `/dashboard`, upload a house photo, see it appear on the left.
- Picking a roof option and clicking Generate shows a loading state, then the before/after slider with the result.
- Switching to driveway tab and re-generating works.
- Layout looks clean on both desktop (≥1024px) and mobile (≤480px). Configurator panel doesn't overflow on mobile.
- No console errors.

---

## Stage 5 — Homepage with static demo

**Goal:** A landing page at `/` that explains the product and lets visitors play with a static demo (no real AI calls).

**Tasks:**
1. Pre-generate demo images. Run the actual pipeline once on a single sample house photo for ~6 variants (3 roofs + 3 driveways) and save the outputs to `public/demo/`. Naming: `public/demo/<category>-<option>.jpg`. Also save the original as `public/demo/original.jpg`.

2. Create `src/app/page.tsx`:
   - **Hero**: headline ("Show customers their dream home in 10 seconds" or similar), subhead, two CTAs (primary: "Try the Demo" → scrolls to demo; secondary: "Open Dashboard" → `/dashboard`).
   - **Static demo section**: reuses the `Configurator` component visually, but wired to a "static mode" prop that just swaps the displayed `<img src>` between pre-generated files instead of calling the API. Same Tesla layout. This is the entire point — visitors feel the product immediately.
   - **How it works**: 3 cards — Upload, Pick, Show. Use simple icons from `lucide-react`.
   - **CTA footer**: big "Start Closing More Deals" button → `/dashboard`.

3. Make the static demo's Configurator share code with the real one. Pattern:
   ```tsx
   <Configurator mode="static" onSelect={(cat, opt) => setDemoImage(`/demo/${cat}-${opt}.jpg`)} />
   ```

**Done when:**
- `/` renders cleanly on mobile + desktop.
- Demo configurator swaps the displayed image instantly when an option is clicked (no API call, no loading state).
- "Open Dashboard" CTA works.

---

## Stage 6 — Mobile polish + error states

**Goal:** Make it feel like a real product on a phone.

**Tasks:**
1. **Mobile dashboard refinements:**
   - Configurator becomes a bottom panel that scrolls within itself; doesn't push the image off screen.
   - Generate button is sticky at the bottom of the viewport.
   - Tap targets ≥44px.

2. **Error handling everywhere:**
   - Upload: reject files >10MB, non-image types — show an inline error.
   - API failures: if Gemini returns no image or errors, surface a clear message ("We couldn't generate this — try a different photo or angle"). Don't dump stack traces.
   - Network timeouts: 60-second client-side timeout on generation requests.

3. **Loading polish:**
   - Skeleton state on the image area while generating.
   - Subtle progress indicator (it'll feel slow at 8–15s — give the user something to look at).

4. **Disclaimer:** small text under generated images: "Visualization only. Actual results may vary based on materials and installation."

5. **Add a `README.md`** for the project covering: setup, env vars, how to add new categories/options, how to run the test script.

**Done when:**
- Tested on Chrome DevTools mobile (iPhone 14, Pixel 7) — no layout breaks.
- Every error path shows a user-friendly message instead of crashing.
- README is enough for the user to onboard a new dev.

---

## Stage 7 — Site shell (nav + footer + route group)

**Goal:** Consistent header and footer across marketing pages without intruding on the dashboard tool.

**Tasks:**
1. Create a Next.js route group `src/app/(marketing)/` so `/`, `/pricing`, and `/contact` share a common layout. The dashboard stays at `src/app/dashboard/` outside the group, with no marketing chrome.
2. Move the existing homepage from `src/app/page.tsx` to `src/app/(marketing)/page.tsx` (URL stays `/`). Delete the old file.
3. Build `src/components/SiteNav.tsx`:
   - Sticky top, backdrop-blurred on scroll.
   - Left: "VisualBuild" wordmark with a `lucide-react` icon (e.g. `Building2`), links to `/`.
   - Center/right: links to `/pricing` and `/contact`.
   - Right: primary CTA button "Open dashboard" → `/dashboard`.
   - Mobile: hamburger (`Menu` / `X`) that toggles a drawer with the same links + CTA. Tap targets ≥44 px.
4. Build `src/components/SiteFooter.tsx`:
   - Brand block (wordmark + one-line tagline).
   - Link column "Product" → Dashboard / Pricing / Contact.
   - "Get in touch" column → phone (pulled from `src/lib/contact.ts`), business hours.
   - Copyright row.
5. Create `src/lib/contact.ts` exporting a typed `CONTACT` object: `phoneDisplay: "(416) 474-3996"`, `phoneHref: "tel:+14164743996"`, `hours`, `responseTime`. Single source of truth for the phone number across `/contact` and the footer.
6. Create `src/app/(marketing)/layout.tsx` rendering `<SiteNav />` + `{children}` + `<SiteFooter />` inside a `min-h-dvh flex flex-col` container.
7. Add a small "← VisualBuild" home link to `src/app/dashboard/page.tsx` (in the configurator panel header) so dashboard users can get back to marketing without browser back. Dashboard does NOT adopt the marketing nav.

**Done when:**
- `/`, `/pricing`, `/contact` all render with the same nav and footer.
- `/dashboard` renders without the marketing nav (full-viewport tool preserved).
- Mobile hamburger opens drawer; tapping a link closes it and navigates.
- No console errors; no hydration warnings.

---

## Stage 8 — Pricing page (`/pricing`)

**Goal:** A real-feeling pricing page driven by a single config file, with monthly tiers, image quotas, overage costs, and per-category add-ons.

**Tasks:**
1. Create `src/lib/pricing.ts` exporting:
   ```ts
   export type PricingTier = {
     id: "starter" | "pro" | "team";
     name: string;
     monthly: number;
     generations: number;
     overagePerImage: number;
     categoriesIncluded: string;
     features: string[];
     highlighted?: boolean;
     ctaLabel: string;
   };
   export type AddOn = {
     id: string;
     name: string;
     monthly: number;
     description: string;
     status: "available" | "coming-soon";
   };
   export type FaqItem = { q: string; a: string };
   export const PRICING_TIERS: PricingTier[] = [ /* Starter $29, Pro $79 (highlighted), Team $199 */ ];
   export const ADD_ONS: AddOn[] = [ /* Roof $9, Driveway $9, Siding/Paint/Windows coming soon */ ];
   export const PRICING_FAQ: FaqItem[] = [ /* 5–6 items */ ];
   ```
   Numbers are placeholders the user can tune in this one file.
2. Build `src/components/PricingCard.tsx` — fed a `PricingTier`. Highlighted tier gets a stronger ring + "Most Popular" badge.
3. Build `src/components/AddOnCard.tsx` — fed an `AddOn`. Coming-soon variants render at reduced opacity with a small badge.
4. Create `src/app/(marketing)/pricing/page.tsx` with these sections:
   - Hero: "Pricing that scales with your closing rate."
   - Three tier cards (Pro highlighted).
   - Add-ons grid (5 cards).
   - Overage explainer paragraph.
   - FAQ accordion or vertical list (use `<details>` for zero-JS or build minimal disclosure).
   - Bottom CTA: "Try the demo" / "Open dashboard".
5. Add a small "Pricing teaser" section to `src/app/(marketing)/page.tsx` above the existing CTA footer, previewing 1–2 tiers and linking to `/pricing`.
6. All "Choose plan" CTAs link to `/dashboard` for now (no checkout).

**Done when:**
- `/pricing` renders all sections cleanly at desktop ≥1024 px and mobile ≤480 px.
- Editing a number in `src/lib/pricing.ts` updates every card via HMR.
- Homepage teaser links to `/pricing`.
- Tap targets ≥44 px on mobile.

---

## Stage 9 — Contact page (`/contact`)

**Goal:** A simple, trustworthy contact page with the user's phone number front and center.

**Tasks:**
1. Create `src/app/(marketing)/contact/page.tsx`:
   - Hero: "Got a question? Talk to a real person."
   - Primary contact card — large `<a href={CONTACT.phoneHref}>` rendering `CONTACT.phoneDisplay`. Tap on mobile opens the dialer.
   - Hours / response-time block (from `CONTACT.hours` and `CONTACT.responseTime`).
   - Bottom CTAs — "Try the demo" / "Open dashboard".
2. The footer renders the SAME `CONTACT` object so the phone number stays in sync everywhere — verify by editing `src/lib/contact.ts` and confirming both update.
3. **No contact form for now.** Phone-only matches the "no DB / no auth" MVP posture. Adding a form would require a backend mail integration (Resend etc.) and is deferred to a future stage.

**Done when:**
- `/contact` renders cleanly mobile + desktop.
- Tapping the phone number on a phone opens the dialer with `+14164743996`.
- Footer phone number matches the contact page (proves shared `CONTACT` config wired).

---

## Stage 10 — Brand theme + dashboard redesign + 3 new categories

**Goal:** Bring the product visual language in line with the logo (blue / black / white, subtle blue accents only), wire 3 additional categories end-to-end without touching the homepage demo, and redesign the dashboard's configurator panel for clearer hierarchy.

**Tasks:**
1. **Theme tokens.** In `src/app/globals.css`, add `--brand` (logo blue, `oklch(0.58 0.19 252)` light / `oklch(0.66 0.18 252)` dark) and `--brand-foreground`. Repoint `--ring` and `--sidebar-ring` at `var(--brand)`. Register both in the `@theme inline` block so Tailwind exposes `bg-brand`, `text-brand`, `text-brand-foreground`, `border-brand`, `ring-brand`. All other neutral tokens stay unchanged — blue is for accents only.
2. **Apply brand color, surgically.** Swap `bg-foreground text-background` → `bg-brand text-brand-foreground` (and adjacent border/ring/text usages) on these primary CTAs only:
   - `src/components/GenerateButton.tsx` primary button
   - `src/components/SiteNav.tsx` "Open dashboard" desktop button + mobile drawer button; change link hovers to `hover:text-brand`
   - `src/components/SiteFooter.tsx` link hovers → `hover:text-brand`
   - `src/components/PricingCard.tsx` highlighted-tier ring, badge, and CTA
   - `src/app/(marketing)/pricing/page.tsx` bottom-section "Open dashboard" CTA
   - `src/app/(marketing)/contact/page.tsx` primary contact card border + icon background + "Open dashboard" CTA
   - `src/app/dashboard/page.tsx` loading spinner + progress bar fill (`text-brand`, `bg-brand`)
   Body text, card surfaces, secondary buttons, error styling, and `HouseViewer` stay neutral.
3. **Add 3 new categories** to `src/lib/categories.ts`: expand `CategoryId` union to 5 IDs and append `front-door`, `garage-door`, `windows` (5 options each, with tuned `promptHint`s and `referencePath`s pointing to the existing `reference-images/<category>/<option>/image.png` files).
4. **API plumbing.** In `src/app/api/generate/route.ts` and `src/app/api/reference/[category]/[option]/route.ts`, replace the hardcoded `CATEGORY_IDS = ["roof","driveway"]` with `CATEGORIES.map((c) => c.id)` so the validation list stays in sync with `categories.ts`.
5. **Bug fix in Gemini prompt builder.** `src/lib/gemini.ts` line 71 had a hardcoded `input.categoryId === "roof" ? "roof" : "driveway"` ternary that mislabels every category beyond the original two. Replace with `CATEGORIES.find(c => c.id === input.categoryId)?.label.toLowerCase() ?? input.categoryId` so the prompt template gets the real category label.
6. **Demo isolation.** The homepage demo at `src/app/(marketing)/page.tsx` shares `Configurator` with the dashboard. Add an additive optional prop `categoryIds?: CategoryId[]` to `src/components/Configurator.tsx` (default = all `CATEGORIES`); pass `categoryIds={["roof", "driveway"]}` from the demo so its tab strip stays a 2-tab look even after the data layer expands. Demo layout, copy, images, and component choice are otherwise untouched.
7. **New `DashboardConfigurator` component.** Create `src/components/DashboardConfigurator.tsx` (modern redesign, dashboard-only):
   - Horizontally scrollable pill-style category tabs with `border-brand` underline on active.
   - 2-column option grid where each card is a thumbnail + label, selected state uses `ring-2 ring-brand` plus a Check badge in `bg-brand`.
   - Same prop shape as the existing `Configurator` so the dashboard swap is mechanical.
8. **Dashboard layout refresh.** In `src/app/dashboard/page.tsx`, swap `Configurator` → `DashboardConfigurator`, restructure the right panel into header (eyebrow + title) → divider → scrolling option area → sticky generate area, brand-color the loading spinner + progress bar fill. Keep secondary action buttons ("Try another style", "Download") neutral.

**Done when:**
- `npx tsc --noEmit` passes; `npm run build` is clean.
- `/dashboard` shows all 6 category tabs in the new configurator. Selecting a non-roof, non-driveway option (e.g. `front-door / navy-blue`) generates successfully with the correct category label in the Gemini prompt.
- `/`, `/pricing`, `/contact` render with primary CTAs in brand blue; body, headings, cards, and borders stay neutral.
- Homepage demo renders identically to before — same 2-tab strip, same demo images, same layout, same copy.
- Focus rings (Tab through interactive elements) are blue; Pro pricing tier shows blue ring + "Most Popular" badge.
- Tap targets ≥44 px on mobile; no horizontal page scroll.

---

## Future stages (out of scope for now — do NOT build these yet)
- User accounts / auth (Clerk or Supabase)
- Project history / saved generations (Postgres + Supabase Storage)
- Stripe subscriptions + credit system
- Share links (public before/after pages)
- Quote generation, CRM integrations
- Full custom masking (tap-to-segment with SAM 2)
- More categories: siding, windows, doors, exterior paint
- Multiple variants per generation (pick best of 3)

When the user requests one of these, propose adding it as a new stage in this file before writing code.

---

## Working principles for Claude Code on this project
- **Don't over-engineer.** No DB, no auth, no caching layer in MVP. In-memory only.
- **Prefer server actions / route handlers** over a separate backend. The Gemini call MUST happen server-side (API key never touches the client).
- **Keep the `CATEGORIES` config as the single source of truth** for what shows up in the UI. Adding a new option should be one config edit + one image file.
- **Test the AI quality early and often.** If outputs degrade after a prompt change, roll back.
- **Be honest about limits.** If a stage's task is unclear, stop and ask the user before guessing.
