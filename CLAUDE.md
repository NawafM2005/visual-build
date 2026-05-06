# CLAUDE.md — AI Home Transformation Tool

## Project overview
A web app where contractors upload a photo of a customer's house, pick an upgrade (e.g. "charcoal asphalt roof", "brick paver driveway"), and see an AI-generated "after" photo. The MVP shipped without auth or persistence; the multi-tenant phase (Stages 11–20) added Supabase auth, per-business data isolation, persistence, custom options, share links, and admin tooling. Stages 21–24 cover the next batch of features: stricter per-category prompts, a "Custom prompt" textbox option, custom categories per business, and a before/after PDF download.

## Tech stack
- **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui**
- **Gemini 2.5 Flash Image** ("Nano Banana") via `@google/genai` for image editing
- **Supabase** — auth, Postgres, storage. `@supabase/ssr` for Next.js server-side auth integration
- **Row-Level Security (RLS)** policies on every table so businesses can never see each other's data
- **Local filesystem** for built-in reference images (committed to repo)
- Deployed to **Vercel** with custom domain

## Product rules (read before any stage)
- **One plan, fixed price, fixed monthly generation cap.** No tiers. All businesses get all categories.
- **Built-in categories are global.** Only the operator (you) adds new built-in categories. They appear for every business automatically.
- **Custom categories AND custom options are per-business.** Any employee in the business can create them, and changes apply to everyone in that business. (Custom *categories* shipped in Stage 23; before that the rule was custom options only.)
- **Customizations are per-business, not per-employee.** Any employee can hide/show categories or add custom options/categories, and changes apply to everyone in that business.
- **Usage rolls up to the business.** If employee A generates 10 images and employee B generates 5, the business has used 15.
- **Account creation is manual.** You create businesses + employees via an admin page. No self-serve sign-up.
- **Generation cap resets on the 1st of each calendar month.**
- **Share links are public, revocable, and unbranded by default** (later you can add per-business branding).

## How the AI works
The model takes the user's house photo + a reference image of the desired material + a text prompt. It edits the house photo to apply the material from the reference. Built-in reference images live in `reference-images/<category>/<option-id>/image.png`; custom-option references live in Supabase Storage under `custom-references/<business-id>/<custom-option-id>.jpg`.

Each category has its own strict-scope prompt template (Stage 21+) that explicitly calls out what counts as "the thing to edit" and which visually-confusable surfaces to leave alone. Templates are composed from a shared "frame" (dimension lock, aspect ratio, photoreal lighting) plus per-category rules. Custom categories use a generic builder fed the business-supplied target/preserve hints.

## Folder structure
```
reference-images/                ← built-in reference materials
src/
  app/
    (marketing)/                 ← public pages: /, /pricing, /contact
    (auth)/login/                ← public sign-in page
    (app)/                       ← authed app, protected by middleware
      dashboard/                 ← main configurator tool
      usage/                     ← monthly usage view
      categories/                ← visibility + custom options/categories
    s/[shareId]/                 ← public share page (NOT in (app) group)
    admin/                       ← operator-only admin tools
    api/
      generate/                  ← Gemini call + persistence
      shares/                    ← create / revoke share links
      custom-options/            ← per-business custom options
      custom-categories/         ← per-business custom categories (Stage 23+)
      visibility/                ← hide/show category or option
      reference/[category]/[option]/  ← thumbnails for built-in options
      projects/[id]/generations/ ← per-project history
      admin/                     ← admin-only routes
  components/
    ImageUploader.tsx
    HouseViewer.tsx
    Configurator.tsx              ← marketing demo only
    DashboardConfigurator.tsx     ← authed dashboard
    CustomPromptPanel.tsx         ← Stage 22+
    GenerateButton.tsx
    SiteNav.tsx, SiteFooter.tsx
    PricingCard.tsx, AddOnCard.tsx
    ShareImageViewer.tsx
  lib/
    categories.ts                 ← built-in CATEGORIES config (source of truth)
    gemini.ts                     ← Gemini wrapper (no prompt content here from Stage 21)
    prompts/                      ← per-category prompt builders (Stage 21+)
    pdf/                          ← before/after PDF builder (Stage 24+)
    contact.ts, pricing.ts
    supabase/
      client.ts                   ← browser client
      server.ts                   ← server client
      admin.ts                    ← service-role client (admin routes only)
    db/
      queries.ts                  ← typed query helpers per table
      types.ts                    ← generated from supabase CLI
public/demo/                      ← static homepage demo images
supabase/
  migrations/                     ← versioned SQL migrations (checked in)
scripts/
  test-edit.ts                    ← CLI smoke test for Gemini outputs
```

## How to use this file
You are Claude Code. Execute **one stage at a time.** After finishing a stage:
1. Self-check against the stage's "Done when" criteria.
2. Update the **Current stage** line below.
3. **Stop and wait** for the user to say "next stage" before starting the following one.
4. If a stage's acceptance check fails, fix it before marking complete.

Never skip ahead. Never combine stages. If you hit a blocker, stop and ask.

## Current stage
**Stages 1–24 complete.** All planned phases shipped.

> Operator note: applying the Stage 22 + 23 migrations (`supabase/migrations/20260505000001_custom_prompts.sql` and `…000002_custom_categories.sql`) is required before the new flows work. Run them in order via `supabase db push` or paste into the Supabase SQL editor. Stage 23 also touches `custom_options` (adds `custom_category_id`, drops `category_id NOT NULL`) and `generations` (adds `custom_category_id`), so even existing built-in flows will break without it. Stage 24 needs no migration — `pdf-lib` runs entirely client-side.

---

## Stage 1 — Scaffold the project ✅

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

## Stage 2 — Reference image system ✅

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

## Stage 3 — Gemini integration (CLI test first, no UI) ✅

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

## Stage 4 — Dashboard UI (the core deliverable) ✅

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

## Stage 5 — Homepage with static demo ✅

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

## Stage 6 — Mobile polish + error states ✅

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

## Stage 7 — Site shell (nav + footer + route group) ✅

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

## Stage 8 — Pricing page (`/pricing`) ✅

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

## Stage 9 — Contact page (`/contact`) ✅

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

## Stage 10 — Brand theme + dashboard redesign + 3 new categories ✅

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
- Tap targets ≥ 44 px on mobile; no horizontal page scroll.

---

## Stage 11 — Supabase project + auth scaffold ✅

**Goal:** Auth works end to end. Unauthenticated users get redirected to login. Logged-in users see the dashboard. No DB tables yet.

**Tasks:**
1. User creates a Supabase project at supabase.com (you can't do this for them). Tell them what to grab:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never to client)
2. Add these to `.env.local`. Update `.env.example` to match.
3. Install: `npm i @supabase/supabase-js @supabase/ssr`
4. Create `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts` following the latest `@supabase/ssr` patterns. Verify the current API in their docs — patterns have shifted a few times.
5. Create `src/middleware.ts`:
   - Reads the Supabase session cookie
   - If user is unauthenticated and the path is under `/dashboard`, `/usage`, `/categories`, or `/admin` → redirect to `/login`
   - If user is authenticated and on `/login` → redirect to `/dashboard`
   - Public paths (`/`, `/s/[shareId]`, static assets) are always accessible
6. Build `/login` page:
   - Email + password form, no sign-up link (manual creation only)
   - On submit, calls `supabase.auth.signInWithPassword`
   - Error states: invalid credentials, network failure
   - Simple shadcn `Card` + `Input` + `Button` layout
7. Add a sign-out button somewhere temporary (e.g. the dashboard header) that calls `supabase.auth.signOut` and redirects to `/login`.
8. Manually create one test user via the Supabase dashboard (Authentication → Users → Add user). Use this for testing the rest of the build.

**Done when:**
- Visiting `/dashboard` while logged out redirects to `/login`.
- Logging in with the test user redirects to `/dashboard` and the existing tool still works.
- Signing out kicks the user back to `/login`.
- No DB tables exist yet — that's Stage 12.

---

## Stage 12 — Database schema + RLS ✅

**Goal:** Every table the app needs, with row-level security policies that make cross-tenant access impossible.

**Tasks:**
1. Create a `supabase/migrations/` folder. Write SQL migrations (don't use the dashboard SQL editor for one-off changes — keep migrations versioned in the repo).

2. Tables to create:

   **`businesses`**
   - `id` uuid PK default `gen_random_uuid()`
   - `name` text not null
   - `plan` text not null default `'standard'`
   - `monthly_generation_cap` int not null default `100`
   - `created_at` timestamptz default `now()`

   **`business_users`** (links Supabase Auth users to businesses)
   - `user_id` uuid PK, references `auth.users(id)` on delete cascade
   - `business_id` uuid not null, references `businesses(id)` on delete cascade
   - `role` text not null default `'member'` (allowed: `'owner'`, `'member'`)
   - `created_at` timestamptz default `now()`
   - A user belongs to exactly one business for now

   **`projects`**
   - `id` uuid PK default `gen_random_uuid()`
   - `business_id` uuid not null, references `businesses(id)` on delete cascade
   - `created_by` uuid references `auth.users(id)` on delete set null
   - `name` text not null
   - `original_image_path` text not null (Supabase Storage path)
   - `created_at` timestamptz default `now()`
   - Index on `business_id`

   **`generations`**
   - `id` uuid PK default `gen_random_uuid()`
   - `project_id` uuid not null, references `projects(id)` on delete cascade
   - `business_id` uuid not null (denormalized for fast usage queries)
   - `created_by` uuid references `auth.users(id)` on delete set null
   - `category_id` text not null
   - `option_id` text (nullable — null when using custom_option_id)
   - `custom_option_id` uuid (nullable, references `custom_options(id)`)
   - `output_image_path` text not null
   - `created_at` timestamptz default `now()`
   - Index on `(business_id, created_at)` for monthly usage queries
   - Check constraint: exactly one of `option_id` or `custom_option_id` is non-null

   **`hidden_options`** (records what a business has chosen to hide)
   - `business_id` uuid, references `businesses(id)` on delete cascade
   - `category_id` text not null
   - `option_id` text not null
   - PK: `(business_id, category_id, option_id)`

   **`hidden_categories`** (entire categories hidden by a business)
   - `business_id` uuid, references `businesses(id)` on delete cascade
   - `category_id` text not null
   - PK: `(business_id, category_id)`

   **`custom_options`** (business-defined options within existing categories)
   - `id` uuid PK default `gen_random_uuid()`
   - `business_id` uuid not null, references `businesses(id)` on delete cascade
   - `category_id` text not null
   - `label` text not null
   - `description` text (the user-supplied "dark grey shingles" hint, used in prompt)
   - `reference_image_path` text not null
   - `is_active` boolean default `true`
   - `created_at` timestamptz default `now()`
   - Index on `(business_id, category_id)`

   **`shares`**
   - `id` uuid PK default `gen_random_uuid()` (this becomes the public URL slug)
   - `generation_id` uuid not null, references `generations(id)` on delete cascade
   - `business_id` uuid not null
   - `is_public` boolean default `true`
   - `view_count` int default `0`
   - `created_at` timestamptz default `now()`

3. **Enable RLS on every table**: `alter table <name> enable row level security;`
4. **RLS policies** — write a helper SQL function `auth_business_id()` that returns the calling user's `business_id` from `business_users`. Then on every table, the read/write policy is `business_id = auth_business_id()`. Two exceptions:
   - `business_users` — user can read their own row
   - `shares` — public read when `is_public = true` (anonymous SELECT allowed)
5. Create Supabase Storage buckets:
   - `house-photos` (private) — original uploads
   - `generations` (private) — AI outputs
   - `custom-references` (private) — business-uploaded reference images
   - Storage policies mirror the table RLS: a user can only access objects in folders prefixed with their `business_id`. Path convention: `<bucket>/<business_id>/<...>`
6. Generate TypeScript types from the schema: `npx supabase gen types typescript --local > src/lib/db/types.ts`. Add an npm script for regenerating.
7. Manually create one business + link your test user to it via SQL. Document the SQL in a comment in the migration file or in `README.md` so the user can repeat it.

**Done when:**
- Migrations apply cleanly to a fresh Supabase project.
- Every table has RLS enabled.
- Manually inserting two businesses + two users (one per business) and querying as user A returns zero rows from user B's data.
- Storage buckets exist with correct policies.
- TypeScript types are generated and importable.

---

## Stage 13 — App shell with tabs ✅

**Goal:** The authenticated app has a consistent layout with three tabs (Generate, Usage, Categories) and a header showing the business name + sign-out. No new functionality — just routing and layout.

**Tasks:**
1. Create `src/app/(app)/layout.tsx`:
   - Server component that fetches the current user's business + email
   - If somehow a logged-in user has no `business_users` row, render an error page ("Account not configured. Please contact support.") instead of crashing
   - Renders a header (business name, user email, sign-out button)
   - Renders a tab nav: **Generate** (`/dashboard`), **Usage** (`/usage`), **Categories** (`/categories`)
   - Active tab is highlighted based on current path
2. Move existing dashboard from `/dashboard` into `(app)/dashboard/page.tsx` if not already there.
3. Create stub pages for `/usage` and `/categories` — just a heading and "coming soon".
4. Mobile: tabs become a bottom nav bar. Header collapses to just business initial + sign-out icon.
5. Add a `useCurrentUser()` hook (or server helper `getCurrentUser()`) that returns `{ userId, email, businessId, businessName, role }`. Every authed page uses this.

**Done when:**
- Logged-in user lands on `/dashboard`, sees their business name in the header, sees three tabs, and the active tab is highlighted.
- Clicking each tab routes correctly.
- Sign-out works from the header.
- Mobile layout doesn't break.

---

## Stage 14 — Persist projects + generations ✅

**Goal:** The existing dashboard now saves everything. Uploading a photo creates a `project`. Each generation creates a `generation` row + uploads images to Storage. Refreshing the page shows your past projects.

**Tasks:**
1. Refactor `/api/generate`:
   - Authenticated only — reject anonymous calls
   - Accepts `projectId` (existing project) OR `originalImage` (new project)
   - If new project: upload original to `house-photos/<business_id>/<project_id>.jpg`, insert `projects` row
   - Call Gemini as before
   - Upload result to `generations/<business_id>/<generation_id>.jpg`
   - Insert `generations` row with all the metadata
   - **Before generating, check monthly usage against the cap.** Query: count of generations for `business_id` where `created_at >= date_trunc('month', now())`. If >= cap, return 402 with a clear error.
   - Return signed URLs for both images (signed because buckets are private)
2. Update the dashboard to:
   - On load, fetch the most recent project for the business (if any) and let user resume it, OR show "Start new project" CTA
   - Sidebar/drawer listing recent projects (last 10), click to switch
   - "New Project" button clears the canvas
   - Each generation appears in a per-project history (small thumbnails below the main viewer) so the contractor can flip back to past variants during a sales call
3. Helper functions in `src/lib/db/`:
   - `getRecentProjects(businessId, limit)`
   - `getProjectGenerations(projectId)`
   - `createProject(...)`, `createGeneration(...)`
   All use the SSR Supabase client so RLS enforces tenancy.
4. Signed URL generation: 1-hour expiry is fine for in-app viewing. The dashboard re-fetches on revisit.

**Done when:**
- Uploading a photo + generating creates rows in `projects` and `generations`, plus files in Storage.
- Refreshing the page shows the last project + its generation history.
- Switching between recent projects works.
- Hitting the monthly cap shows a clear "You've reached this month's limit — resets on the 1st" message.
- A second test business cannot see the first business's projects (verify by signing in as the other test user).

---

## Stage 15 — Usage tab ✅

**Goal:** A clear page showing monthly usage, the cap, plan info, and how to contact you for new categories.

**Tasks:**
1. `/usage/page.tsx` — server component that queries:
   - Generation count this calendar month for the business
   - Generation count last month (for comparison)
   - Days remaining until reset
2. UI:
   - Large progress bar: "47 of 100 generations used this month"
   - Resets in: "12 days (resets Dec 1)"
   - Plan card: plan name, price (hardcoded for now since no Stripe yet), generation cap, what's included
   - Per-employee breakdown table: each employee's usage this month (name, email, generations) — useful for owner to see who's using it
   - "Need a new category?" section with your phone number + a "Tap to text" link (`sms:` URL with prefilled message)
3. Visual polish: the progress bar changes color (green → amber → red) as it approaches the cap.

**Done when:**
- Usage page shows accurate counts (verified by generating 5 times and checking the count).
- Per-employee table renders.
- Contact-for-categories section is prominent.

---

## Stage 16 — Categories tab (visibility + custom options) ✅

**Goal:** A page where any employee in the business can hide/show categories, hide/show options within a category, and add/edit/delete custom options.

**Tasks:**
1. `/categories/page.tsx`:
   - Lists all 6 categories from `CATEGORIES` config
   - Each category has a toggle: "Show in dashboard" (writes to `hidden_categories`)
   - Expanding a category shows all its built-in options + custom options for this business
   - Each option has a toggle: "Show in dashboard" (writes to `hidden_options`)
   - At the bottom of each category: "Add custom option" button
2. **Add custom option modal:**
   - Reference image upload (drag-drop, image preview, max 5MB)
   - Label field (required, e.g. "Owens Corning Storm Cloud")
   - Description field (optional, e.g. "dark grey shingles with subtle texture") — placeholder text explains it's used to guide the AI
   - Save → uploads image to `custom-references/<business_id>/<custom_option_id>.jpg`, inserts `custom_options` row
3. **Edit / delete custom options:**
   - Edit: open same modal pre-filled
   - Delete: soft delete by setting `is_active = false` (don't hard delete — past generations reference this row)
4. API routes:
   - `POST /api/custom-options` — create
   - `PATCH /api/custom-options/[id]` — update
   - `DELETE /api/custom-options/[id]` — soft delete
   - `POST /api/visibility/category` — toggle category hidden state
   - `POST /api/visibility/option` — toggle option hidden state
5. All routes are auth-protected and verify the resource belongs to the user's business (RLS handles most of this but double-check in the route too).

**Done when:**
- An employee can hide a category and that category disappears from the dashboard configurator.
- An employee can hide a built-in option and it disappears from the configurator.
- An employee can add a custom option, see it in the configurator, and pick it for generation.
- Editing a custom option's label/description updates it everywhere.
- Soft-deleting a custom option removes it from the configurator but past generations still display correctly.
- Changes made by employee A in business X are immediately reflected for employee B in the same business.

---

## Stage 17 — Custom options work in the generation pipeline ✅

**Goal:** The configurator and generation API treat custom options as first-class.

**Tasks:**
1. Update the dashboard's data loading:
   - Server-side, fetch:
     - `CATEGORIES` (static config)
     - `hidden_categories` for this business
     - `hidden_options` for this business
     - `custom_options` for this business (active only)
   - Compose into the visible category list (filter hidden, append custom options under their parent category)
2. Update `Configurator.tsx` to render custom option cards alongside built-in ones, with a small "Custom" badge.
3. Update the generation flow:
   - When user picks a custom option, the API call sends `customOptionId` instead of `optionId`
   - Server-side, `/api/generate` looks up the custom option, downloads its reference image from Storage, builds the prompt using the custom `description`, sends to Gemini
   - Generation row stores `custom_option_id` instead of `option_id`
4. Display the chosen option's label correctly in the generation history regardless of whether it was built-in or custom.

**Done when:**
- A business can generate using their own custom roof option and the result reflects the custom reference image.
- Generation history correctly shows the custom option's label.
- Hidden options/categories don't appear in the configurator at all.

---

## Stage 18 — Share links ✅

**Goal:** Every generation can be shared via a public, no-auth URL showing before + after side-by-side. Customer-facing UI is clean.

**Tasks:**
1. **Share button** on each generation in the dashboard. Click → calls `POST /api/shares` with `generationId` → returns share URL.
2. `POST /api/shares`:
   - Verifies generation belongs to user's business
   - Creates a `shares` row, returns `https://<host>/s/<share_id>`
   - If a share already exists for this generation, return the existing one (don't create duplicates)
3. **Public share page** at `/s/[shareId]/page.tsx`:
   - Server component, fetches share + generation + project
   - If `is_public = false` or share doesn't exist → 404
   - Increments `view_count` (best-effort, don't block render)
   - Layout:
     - Top: project name or category label (e.g. "Roof Visualization")
     - Side-by-side images: before on left, after on right (stacked vertically on mobile)
     - Labels under each image: "Current" and "With [Option Label]"
     - Disclaimer: "Visualization only. Actual results may vary."
     - Small footer: "Created with [yourbrand]" link
   - **No drag slider** — just two static images side by side
   - Fully responsive, looks good when texted as a link preview (set OG meta tags so it gets a nice preview card)
4. **Revoke share**: in the dashboard, a "Revoke share" option sets `is_public = false`. Public page now 404s.
5. Signed URLs for the images on the public page need to be longer-lived (or use public bucket policy specifically for shared images — your call). Simplest: when a share is created, copy the images to a `public-shares` bucket with public read access; when revoked, delete from that bucket.

**Done when:**
- Generating an image, clicking Share, copying the URL, and opening in an incognito window shows the before/after page.
- The share page renders correctly on mobile (iPhone Safari, Android Chrome).
- Revoking a share makes the URL return 404.
- View count increments when the link is opened.

---

## Stage 19 — Admin tooling for the operator ✅

**Goal:** You can create new businesses + add employees to existing businesses without touching the database.

**Tasks:**
1. `/admin` route, gated by checking the logged-in user's email against an env var `ADMIN_EMAIL`. If no match → 404.
2. **Create business form:**
   - Business name
   - Owner email + temporary password
   - Submit → creates Supabase Auth user via service-role client, creates `businesses` row, creates `business_users` row with role `'owner'`
3. **Add employee form:**
   - Pick business from dropdown
   - Employee email + temporary password
   - Submit → creates Auth user, creates `business_users` row with role `'member'`
4. **List businesses page:** name, owner email, employee count, total generations this month, generation cap. Click a business to see its employees + their usage.
5. All admin actions use the service-role client (`src/lib/supabase/admin.ts`). **Never expose the service-role key to the browser** — these routes are server-only.

**Done when:**
- You can create a new business and its owner from the admin UI.
- You can add an employee to that business.
- The new owner can log in immediately and access their dashboard.
- The new employee can log in and shares the same business view.
- Trying to access `/admin` while logged in as a non-admin returns 404.

---

## Stage 20 — Polish + deployment ✅

**Goal:** The app is ready to put in front of paying contractors.

**Tasks:**
1. Error states everywhere:
   - "You've hit your monthly cap" with date of reset
   - "Generation failed — try a different photo or angle" (when Gemini errors)
   - "This share link has been removed" (revoked share)
   - "Account not configured" (user with no business)
2. Loading states: skeletons for project lists, spinners on save buttons, optimistic toggles for visibility.
3. Toast notifications for actions (custom option saved, share copied, etc.) — use shadcn `sonner`.
4. **Vercel deployment:**
   - All env vars set in Vercel dashboard (don't forget `SUPABASE_SERVICE_ROLE_KEY` is server-only — Vercel doesn't expose it to the client by default, but verify)
   - Custom domain hooked up
   - Preview deploys on PRs (default behavior)
5. **README.md update:**
   - How to run locally (env vars, Supabase setup, `npm run dev`)
   - How to add a new category (config edit + reference images + redeploy)
   - How to apply migrations
   - How to manually create a business if the admin UI is down
6. Smoke test the full flow on production: create business → log in → upload photo → generate → share → view share on phone → revoke share.

**Done when:**
- All known error paths show user-friendly messages.
- Production deploy works.
- README is complete enough for a future you (or a contractor doing dev) to onboard cold.
- A real contractor could use this end-to-end without hitting a confusing error.

---

## Stage 21 — Per-category strict prompts

**Goal:** Replace the single shared `buildPrompt` template in `src/lib/gemini.ts` with a per-category prompt registry. Each category gets its own template that explicitly calls out what counts as "the thing to edit" and which visually-confusable surfaces to leave alone. This is foundational for Stages 22–23.

**Tasks:**

1. Create `src/lib/prompts/index.ts` exporting a registry:
   ```ts
   export type PromptInputs = {
     categoryLabel: string;
     promptHint: string;     // material/style description
     width: number;
     height: number;
   };
   export type PromptBuilder = (i: PromptInputs) => string;
   export const BUILT_IN_PROMPTS: Record<CategoryId, PromptBuilder>;
   ```
   And one builder file per built-in category (`roof.ts`, `driveway.ts`, `front-door.ts`, `garage-door.ts`, `windows.ts`). Each one composes a small shared "frame" (dimension lock, aspect ratio, lighting/photoreal rules — extracted from the current `buildPrompt`) with category-specific scope rules:

   - **roof.ts** — keep current 2-step vegetation-removal logic; add: "Edit ONLY the roof of the primary subject house. Do NOT modify the roofs of any neighboring houses, sheds, garages, or detached structures visible in the background. Skylights, solar panels, and chimneys remain unchanged in shape and position."
   - **driveway.ts** — keep current vehicle-preservation logic; add: "Edit ONLY the main driveway running from the garage/house to the public street. Do NOT modify walkways, sidewalks, patios, pool decks, garden paths, or any pavement that is not the primary driveway, even when the materials look similar."
   - **front-door.ts** — "Edit ONLY the primary front-entry door. Do NOT modify the garage door, side doors, screen/storm doors, sidelight panels, transom windows, surrounding trim, or door hardware location. The door's frame, threshold, and surrounding wall stay unchanged."
   - **garage-door.ts** — "Edit ONLY the garage door panel itself. Do NOT modify the front door, windows, garage trim, soffits, or driveway. The door's outline and rails stay unchanged in position and proportion."
   - **windows.ts** — "Edit ONLY the windows on the house facade. Do NOT modify the front door, the garage door, doors with glass, sidelights, transoms above doors, or any glazing that is part of a door system. Window outlines, sash positions, and frame thickness stay in their original positions."

2. Refactor `src/lib/gemini.ts`:
   - Remove the in-file `buildPrompt` function.
   - Import `BUILT_IN_PROMPTS` and select the builder by `input.categoryId`.
   - Keep the `customRefBuffer` / `customPromptHint` / `customRefMime` fields exactly as they are.
   - Add two new optional fields to `GenerateEditInput`:
     ```ts
     customCategoryPrompt?: { targetDescription: string; preserveHints: string };
     freeformPromptHint?: string; // when user typed a custom prompt; replaces option promptHint
     ```
     When `customCategoryPrompt` is set, build the prompt with a generic builder (`src/lib/prompts/custom-category.ts`) that interpolates `targetDescription` (what to edit) and `preserveHints` (what to leave alone) into the shared frame.
     When `freeformPromptHint` is set, it is used as `promptHint`; the rest of the template (per-category strict scope) still applies.

3. Bump `PROMPT_LIBRARY_VERSION` in `src/lib/categories.ts` from `"v4"` → `"v5"` so the existing `[gemini] prompt-library=...` log line lets us spot the rollout in production.

4. **Sanity test before merging:** run `npm run test:edit` against the Stage 3 test image for each category. Eyeball the outputs in `scripts/output/` to confirm:
   - Driveway test does not repaint the visible patio/walkway.
   - Roof test does not repaint the neighbor's roof in the background.
   - Front-door test does not repaint a visible garage door in the same frame.
   - Generated image dimensions still match the input pixel-for-pixel.

**Done when:**
- `npx tsc --noEmit` passes; `npm run build` is clean.
- `src/lib/gemini.ts` no longer contains a hardcoded prompt template — it calls into `src/lib/prompts/`.
- Each built-in category routes to its dedicated builder in `BUILT_IN_PROMPTS[categoryId]`.
- `PROMPT_LIBRARY_VERSION === "v5"` and the log line reflects it.
- Manual smoke test on `npm run test:edit` shows the strict-scope rules holding for at least driveway-vs-patio and front-door-vs-garage-door.

---

## Stage 22 — "Custom prompt" option (textbox + optional reference image)

**Goal:** Add a special, always-present option card at the end of every category's option list labeled "Custom prompt". When selected, the right-side panel reveals a required text field and an optional image-upload tile. Generation uses the user's typed text as the material spec and the optional image as the reference. Ad-hoc — nothing is saved to `custom_options`.

**Tasks:**

1. **Configurator surface (dashboard only).**
   - In `src/components/DashboardConfigurator.tsx`, after rendering built-in + saved-custom options, append one synthetic card with id `__custom_prompt__` and label "Custom prompt". Use a distinct visual treatment (dashed border, pencil icon from `lucide-react`).
   - When selected, fire `onOptionChange("__custom_prompt__")` like any other option.
   - Do NOT add this card in the marketing `Configurator.tsx`. Demo stays static.

2. **Custom prompt panel.**
   - New component `src/components/CustomPromptPanel.tsx`. Renders only when `selectedOption === "__custom_prompt__"`.
   - Required `<textarea>` (placeholder: e.g. "Describe the material or style — 'cedar shake roof in warm brown with thick shadow lines'"). Min 8 chars, max 600 chars; live counter.
   - Optional reference image tile (drag-drop + click-to-pick, JPEG/PNG, ≤5 MB). Shows preview when filled; "X" to clear.
   - Mounts inside the `DashboardClient` right panel, below the option grid, above the sticky generate button.

3. **Dashboard wiring (`src/app/(app)/dashboard/DashboardClient.tsx`).**
   - Add state: `customPromptText: string`, `customPromptImage: File | null`.
   - `canGenerate` becomes `(image uploaded) AND (selectedOption !== null) AND (selectedOption !== "__custom_prompt__" OR customPromptText.trim().length >= 8)`.
   - In `handleGenerate`, when `selectedOption === "__custom_prompt__"`:
     - Append `customPromptText` (FormData string) and, if present, `customPromptImage` (FormData File `customRefImage`).
     - Do NOT append `optionId` or `customOptionId`.

4. **API route changes (`src/app/api/generate/route.ts`).**
   - Detect "custom prompt" mode: `customPromptText` present and both `optionId` / `customOptionId` empty.
   - Validate `customPromptText` (8–600 chars, trimmed).
   - If `customRefImage` is present, validate type/size like the existing custom-options route does.
   - Call `generateEdit` with `freeformPromptHint: customPromptText` plus, when an image is supplied, `customRefBuffer` / `customRefMime`. When no image is supplied, `gemini.ts` must skip the second-image part of the `parts` array (text-only reference).
   - Persist generations: add a new optional `custom_prompt_text` column to `generations` (migration in this stage). Update the existing check constraint to allow exactly one of `(option_id, custom_option_id, custom_prompt_text)`.
   - Storage of an ad-hoc reference image is not required — discard the buffer after the Gemini call.

5. **`src/lib/gemini.ts`.**
   - When `freeformPromptHint` is set, pass it through as `promptHint` into the per-category builder from Stage 21.
   - When neither `customRefBuffer` nor an option `referencePath` is available, build the `parts` array with only the text + user image (skip the reference part). This is the only path that drops the second image.

6. **Generation history rendering.**
   - In `src/lib/db/queries.ts`, when the row has `custom_prompt_text`, return a synthetic `optionLabel = "Custom prompt"` (truncate the text for tooltip on hover).
   - History thumbnails render as normal.

7. **Migration.** `supabase/migrations/20260505000001_custom_prompts.sql`:
   ```sql
   alter table generations add column custom_prompt_text text;
   alter table generations drop constraint generations_option_check;
   alter table generations add constraint generations_option_check check (
     (option_id is not null and custom_option_id is null and custom_prompt_text is null) or
     (option_id is null and custom_option_id is not null and custom_prompt_text is null) or
     (option_id is null and custom_option_id is null and custom_prompt_text is not null)
   );
   ```
   Regenerate `src/lib/db/types.ts`.

**Done when:**
- Selecting the "Custom prompt" card on any category surfaces the textarea + image tile.
- Generate works text-only (no reference image) and text + reference image.
- A new generation row lands with `custom_prompt_text` set and both option fields null.
- Generation history shows "Custom prompt" as the label.
- `tsc --noEmit` and `npm run build` are clean.

---

## Stage 23 — Custom categories per business

**Goal:** Lift the "options only" restriction. A business can create a brand-new category (e.g. "Fence", "Pool deck", "Mailbox") with their own scope rules. The new category appears in the dashboard tab strip alongside built-ins, supports custom options, and uses the strict-prompt scaffolding from Stage 21.

**Tasks:**

1. **Migration `supabase/migrations/20260505000002_custom_categories.sql`:**
   ```sql
   create table custom_categories (
     id                  uuid primary key default gen_random_uuid(),
     business_id         uuid not null references businesses(id) on delete cascade,
     label               text not null,
     target_description  text not null,   -- "the perimeter fence around the yard"
     preserve_hints      text not null,   -- "the house, lawn, sky, neighbors, vehicles"
     is_active           boolean default true,
     created_at          timestamptz default now()
   );
   create index custom_categories_business_idx on custom_categories(business_id);

   alter table custom_options add column custom_category_id uuid references custom_categories(id) on delete cascade;
   alter table custom_options alter column category_id drop not null;
   alter table custom_options add constraint custom_options_category_check check (
     (category_id is not null and custom_category_id is null) or
     (category_id is null and custom_category_id is not null)
   );

   alter table generations add column custom_category_id uuid references custom_categories(id);
   alter table generations drop constraint if exists generations_category_check;
   alter table generations add constraint generations_category_check check (
     (category_id is not null and custom_category_id is null) or
     (category_id is null and custom_category_id is not null)
   );

   alter table hidden_categories alter column category_id drop not null;
   alter table hidden_categories add column custom_category_id uuid references custom_categories(id) on delete cascade;
   ```
   Add RLS policies for `custom_categories` mirroring the existing `custom_options` pattern (read/write where `business_id = auth_business_id()`). Regenerate `src/lib/db/types.ts`.

2. **API routes.**
   - `src/app/api/custom-categories/route.ts` — `POST` to create (label, target_description, preserve_hints; all required, label ≤ 60 chars).
   - `src/app/api/custom-categories/[id]/route.ts` — `PATCH` to update fields, `DELETE` to soft-delete (`is_active = false`). Mirror the auth + tenancy checks in `src/app/api/custom-options/route.ts`.
   - All routes verify the resource's `business_id` matches the caller's even though RLS already does — defense in depth.

3. **`src/lib/categories.ts`.**
   - Export a new type `CustomCategory = { id: string; label: string; targetDescription: string; preserveHints: string; isActive: boolean }`.
   - Export a helper `effectiveCategories(builtIn, custom, hidden)` that merges built-in `CATEGORIES` with active custom categories minus hidden ones, returning a single ordered list usable by the configurator.

4. **`/categories` tab UI (`src/app/(app)/categories/page.tsx`).**
   - Add a new top section "Your custom categories" with an "Add custom category" button.
   - Modal form: label, target_description (placeholder "Describe what to edit, e.g. 'the perimeter fence around the yard'"), preserve_hints (placeholder "List what to leave alone, e.g. 'the house, lawn, sky, neighbors, vehicles'").
   - List existing custom categories with edit/delete (soft-delete) actions.
   - Inside each custom category, allow adding/editing/deleting custom *options* using the existing `custom_options` flow — pass `customCategoryId` instead of `categoryId`.

5. **Configurator surface.**
   - `src/components/DashboardConfigurator.tsx` accepts a new prop `customCategories: CustomCategory[]`. Tab strip renders built-ins + custom categories, with a small "Custom" badge on the latter.
   - When a custom category is active, the option grid lists only its custom options (built-in options don't apply) plus the synthetic "Custom prompt" card from Stage 22.

6. **`/api/generate` changes.**
   - Accept either `categoryId` (existing built-in id) or `customCategoryId` (uuid). Validate one and only one is set.
   - When `customCategoryId` is set, look up the row, pull `target_description` + `preserve_hints`, pass to `generateEdit` as `customCategoryPrompt`.
   - Persist `custom_category_id` on the generations row instead of `category_id`.

7. **`src/lib/gemini.ts` + `src/lib/prompts/custom-category.ts`.**
   - When `input.customCategoryPrompt` is set, build the prompt via `customCategoryPromptBuilder({ targetDescription, preserveHints, promptHint, width, height })` — a generic builder that interpolates the user-supplied scope into the same dimension/preservation/photoreal frame used in Stage 21.

8. **Generation history rendering.**
   - `src/lib/db/queries.ts` joins `custom_categories` so history can show the right category label even when it's custom.

**Done when:**
- An employee can create a new custom category from `/categories`, add options under it, and see it in the dashboard tab strip immediately.
- Generating against a custom category sends `customCategoryId` to the API, succeeds end-to-end, and persists the generation correctly.
- A second business can't see the first business's custom categories (verify by signing in as the other test user).
- The Stage 19 admin businesses table still tallies generation counts correctly.
- `tsc --noEmit` and `npm run build` are clean.

---

## Stage 24 — Before/after PDF download (toggle)

**Goal:** The dashboard's existing "Download" button keeps producing a single after-image JPG by default, but a small dropdown caret next to it offers a "PDF (before & after)" mode that produces an A4-landscape PDF with both images side-by-side, a title, the option label, and the "Visualization only" disclaimer.

**Tasks:**

1. **Library.** Add `pdf-lib` (`npm i pdf-lib`). It's smaller than jsPDF, has no canvas dependency, and embeds JPEG/PNG natively. Avoid `@react-pdf/renderer` (overkill for one document).

2. **PDF builder.** New file `src/lib/pdf/before-after.ts` exporting:
   ```ts
   export async function buildBeforeAfterPdf(args: {
     originalUrl: string;     // signed URL or blob URL
     generatedUrl: string;
     categoryLabel: string;   // "Roof"
     optionLabel: string;     // "Black Asphalt Shingles" or "Custom prompt"
     projectName: string;
   }): Promise<Blob>;
   ```
   - Fetches both images (`fetch(url).then(r => r.arrayBuffer())`), embeds via `embedJpg` / `embedPng` (sniff first bytes for the format).
   - A4 landscape (842 × 595 pt). Title at top: `"VisualBuild — ${projectName}"`. Subtitle: `"${categoryLabel} • ${optionLabel}"`. Two image boxes side by side, scaled to fit while preserving aspect, with "Before" and "After" labels under each. Footer: "Visualization only. Actual results may vary based on materials and installation."
   - Returns a `Blob` of `application/pdf`.

3. **Download UI (`src/app/(app)/dashboard/DashboardClient.tsx`).**
   - Replace the single `<button>Download</button>` with a button-plus-menu pattern: main button is "Download" (default = the user's last choice, persisted in `localStorage` under `vb.downloadMode`, defaulting to `"image"`); a small caret to the right opens a menu with `Image (after only)` and `PDF (before & after)`.
   - Selecting an option both downloads immediately and updates the persisted default for next time.
   - Filename: `house-${categoryId}-${optionId-or-"custom"}.${ext}` where `ext` is `jpg` or `pdf`.

4. **No server changes.** Both URLs are already in client state; no need for a server-side PDF endpoint.

5. **Mobile.** Caret menu opens as a bottom sheet on viewports ≤ 480 px (use existing shadcn `Drawer` if installed, otherwise a simple sheet div).

**Done when:**
- After a successful generation, clicking the caret menu shows two options.
- Picking "PDF" downloads a valid A4 landscape PDF with before + after, title, labels, and disclaimer (verified by opening in Preview / Adobe Reader on a Mac).
- Picking "Image" still downloads the after-only JPG as today.
- The chosen mode persists across page reloads.
- Tap targets ≥ 44 px on mobile; PDF generation completes in under ~2 s for typical 1–2 MB images.

---

## Future stages (out of scope for now — do NOT build these yet)
- Stripe billing + automated plan management
- Self-serve sign-up + email verification
- Email invites for employees (still manual creation)
- Per-business branding on share pages (logo, colors)
- Share page analytics (views, time-on-page, geographic)
- Webhooks for Stripe events
- Per-employee permissions / roles
- Multi-edit chains (apply roof + driveway + door to one photo)
- Mobile native apps
- API access for contractors who want to embed
- Annual billing + discounts
- Project history / saved generations beyond last-10 sidebar
- Quote generation, CRM integrations
- Full custom masking (tap-to-segment with SAM 2)
- More built-in categories: siding, windows variants, doors variants, exterior paint
- Multiple variants per generation (pick best of 3)

When the user requests one of these, propose adding it as a new stage in this file before writing code.

---

## Working principles
- **Don't over-engineer.** Keep scope tight. The MVP shipped without DB or auth; everything since is additive, not exploratory.
- **Server-side AI calls only.** The Gemini API key never touches the client. Same applies to the Supabase service-role key — it lives only in `src/lib/supabase/admin.ts` and is never imported into a client component.
- **`CATEGORIES` config is the source of truth for built-in categories.** Adding a new built-in option is one config edit + one image file. Custom options/categories layer on top in the database; they never replace.
- **Test the AI quality early and often.** If outputs degrade after a prompt change, roll back via `PROMPT_LIBRARY_VERSION` + git history.
- **RLS is your safety net, not your only guard.** Always also check tenancy in route handlers — defense in depth.
- **Migrations are checked in.** No DB changes via the dashboard SQL editor without a corresponding migration file.
- **Soft-delete custom options/categories.** Hard-deleting orphans past generations and breaks history.
- **Be honest about limits.** If a stage's task is unclear, stop and ask the user before guessing.
