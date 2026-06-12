# VisualBuild — Project Overview

> AI-powered home transformation tool for contractors. Upload a photo of a customer's house, pick an upgrade, and send a photorealistic "after" image with the quote.

**Tagline:** *Sell with a picture, not a pitch.*

---

## 1. The problem

Home-improvement contractors lose deals at the kitchen-table close. They show up with a sample swatch, a paper catalog, and a printed PDF quote — and ask the customer to **imagine** the finished job. Customers can't, so they stall: "Let me think about it." Three follow-up calls and two weeks later, the deal either dies or goes to a competitor who showed them something. The thing that closes the deal is not price; it is **the customer being able to see their own house with the upgrade on it**.

Until now the only way to give them that picture was to pay a designer $200+ and wait days for a Photoshop render — too slow and too expensive for every quote.

## 2. The solution

VisualBuild turns the customer's house photo into a photorealistic "after" image in ~30 seconds, on the contractor's phone, right there at the door.

- Upload a photo (camera or file) or **type the customer's address** and pull a Street View image.
- Pick a material — 21 built-in categories spanning exterior (roof, siding, driveway, doors, windows, paint…), backyard (pool, patio, deck, landscaping…), and interior (flooring, kitchen cabinets, countertops…) — or your own custom catalog.
- The AI edits the house photo, swapping in the chosen material while preserving everything else (lighting, geometry, surrounding context).
- The contractor texts the customer a shareable before/after link or attaches a branded PDF to the quote.
- The customer sees their own house transformed. They sign the same day.

### Goals (product principles)

- **Close deals on-site.** Latency, friction, and quote-cycle time matter more than feature breadth.
- **One plan, one price, no tiers.** Contractors don't want to negotiate their software stack — they want to negotiate roofs.
- **Manual onboarding.** Every business is set up personally. No self-serve signup; no churn from confused trials.
- **Server-side AI only.** API keys never touch a client. Prompt + model changes propagate to every user instantly, no mobile redeploy.
- **Multi-tenant safety.** Row-Level Security on every Supabase table — businesses can never see each other's data.
- **Don't over-engineer.** Ship the contractor's next quote, not a platform.

---

## 3. Products

VisualBuild ships on three surfaces, all backed by the same Supabase database and the same Gemini-powered `/api/*` routes:

| Surface | Status | Location | Audience |
|---|---|---|---|
| **Marketing site** + **web dashboard** | Live in production | `web/` | Contractors at a desk; signed-in employees of a business |
| **Public share pages** | Live | `web/src/app/s/[shareId]` | Customers (no account required) |
| **iOS native app** | Live on App Store | `mobile/` | Contractors on a phone, on the job |
| Android app | Built; not yet submitted | `mobile/` | Future |

### iOS app — public links

- **App Store URL:** https://apps.apple.com/us/app/visualbuild-home-previews/id6770316632
- **App Store name:** VisualBuild — Home Previews
- **Bundle ID:** `com.visualbuild.app`
- **Version:** 1.0.2
- **EAS Project ID:** `d45fc35e-1b16-4226-8f45-d213ff0cf8a8`
- **Tagline (App Store subtitle):** Photoreal renos for contractors

---

## 4. How the AI works

The model takes three inputs and produces a single edited image:

1. **The customer's house photo** (uploaded, snapped, or pulled from Google Street View).
2. **A reference image** of the desired material (e.g. a swatch of charcoal asphalt shingles). Built-in references live in `reference-images/<category>/<option-id>/image.png`; custom-option references live in Supabase Storage under `custom-references/<business-id>/<custom-option-id>.jpg`.
3. **A text prompt** built from a per-category strict-scope template ("only edit X, preserve Y") plus the option-specific material description.

The prompt builders are versioned via `PROMPT_LIBRARY_VERSION` so any regression can be rolled back via git. Built-in categories use rich templates with explicit "leave alone" rules (e.g. "edit only the driveway pavement; preserve walkways, sidewalks, and lawn"); custom categories use a generic builder fed business-supplied target/preserve hints; "Custom prompt" mode lets users type freeform material descriptions.

A backup model kicks in when the primary is overloaded — the response flags `usedBackupModel: true` so the UI can surface a toast.

### Photo cleanup

The "cleanup" feature is a separate preprocess pass that runs before generation: it removes clutter (trees, telephone wires, neighbor's house, parked cars), centers the customer's home, and upscales. Two-phase API:
- `POST /api/preprocess-image/preview` → returns a candidate cleaned image
- `POST /api/preprocess-image/commit` → finalizes it as the project's working photo

### Photo enhance

A separate one-tap preprocess pass that **sharpens and polishes** the working photo *without re-composing it* — distinct from cleanup, which removes clutter and recenters the home. Single-phase: `POST /api/enhance-image/preview` returns the enhanced candidate, which the user keeps as the project's working photo (or, on iOS, saves to Photos). Available on both web and mobile.

### Find by address

If the contractor doesn't have a photo, they type the address. Google Places autocomplete narrows it; Street View returns three angles (left/front/right); the contractor picks one; cleanup runs automatically.

### Generation reliability

The generate route does **not** cancel an in-flight Gemini call when the client disconnects — it composes a 110s timeout signal only. So a render finishes and persists (generation + project rows, storage uploads) even if the contractor backgrounds or closes the app mid-generation; the result surfaces on the next refetch. On iOS the screen is held awake (`expo-keep-awake`) for the duration of a render so device auto-lock can't interrupt the wait, and an `AppState` foreground listener refetches generations/projects so a job that completed while suspended appears automatically.

---

## 5. Tech stacks

### Monorepo (root)

- **Package manager:** pnpm 10.13.1 (workspace)
- **Workspaces:** `web`, `mobile`, `shared`
- **Shared package** holds: `api-types/` (request/response contracts per route), `categories/` (built-in `CATEGORIES` config), `db-types/` (Supabase-generated row/insert/update types), `config/` (pricing.ts, contact.ts), `utils/` (`cn`, `loadingCopy`).
- **Critical rule:** prompts and Gemini wrapper live in `web/` only. Mobile never imports `@google/genai` and never sees `GEMINI_API_KEY`.

### Web app (`web/`)

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| UI | React 19, Tailwind CSS v4, shadcn/ui, `@base-ui/react` |
| Icons | lucide-react |
| AI | Google Gemini 2.5 Flash Image ("Nano Banana") via `@google/genai` |
| Auth + DB | Supabase (`@supabase/ssr` for server-side cookie auth, `@supabase/supabase-js` for client) |
| Storage | Supabase Storage (custom-option reference images) + local filesystem (built-in references) |
| Imaging | `sharp` (server-side resizes/encodes), `pdf-lib` (branded before/after PDFs) |
| Toasts | `sonner` |
| Slider | `react-compare-slider` (before/after comparator) |
| Testing | Vitest (API/unit), Playwright (e2e) |
| Hosting | Vercel (custom domain) |

### iOS app (`mobile/`)

| Layer | Tech |
|---|---|
| Framework | Expo SDK 54, Expo Router 6 (file-based routing, typed routes) |
| Runtime | React Native 0.81.5, React 19.1, new architecture enabled |
| Language | TypeScript |
| Styling | NativeWind v4 (Tailwind classes in RN), Tailwind v3 config |
| Navigation | `@react-navigation/native`, `@react-navigation/bottom-tabs` |
| Server state | `@tanstack/react-query` + `query-async-storage-persister` (offline-tolerant cache) |
| Auth + DB | `@supabase/supabase-js` with `@react-native-async-storage/async-storage` for session persistence |
| Media | `expo-image-picker` (camera + gallery), `expo-image` (cached image rendering), `expo-media-library` (save generated photos), `expo-file-system` |
| UI primitives | `@gorhom/bottom-sheet`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `expo-haptics`, `expo-linear-gradient` |
| Fonts | `@expo-google-fonts/geist` |
| Browser/links | `expo-web-browser`, `expo-linking`, custom URL scheme `visualbuild://` |
| Updates | `expo-updates` (OTA) — `runtimeVersion.policy = "appVersion"` |
| Build/submit | EAS Build + EAS Submit |

### Backend (`supabase/`)

- **Postgres** with **Row-Level Security on every table** — businesses, business_users, projects, generations, custom_categories, custom_options, hidden_categories, hidden_options, shares.
- Versioned migrations checked into `supabase/migrations/` — **no DB changes via the dashboard SQL editor without a corresponding migration file.**
- Service-role key lives only in `web/src/lib/supabase/admin.ts`, used by admin routes and the Bearer-token validation path.
- Generation cap **resets on the 1st of each calendar month**, not 30 days from signup.

---

## 6. Architecture & request flow

```
                                   ┌─────────────────┐
                          ┌────────│  iOS app        │  Bearer JWT
                          │        │  (mobile/)      │
                          │        └─────────────────┘
                          │
  ┌─────────────────┐     │        ┌─────────────────┐
  │  Web dashboard  │─────┼───────>│ Next.js /api/*  │
  │  (web/)         │     │        │ - auth helper   │
  └─────────────────┘     │        │   accepts BOTH  │
                          │        │   cookie + JWT  │
  ┌─────────────────┐     │        │ - rate limits   │
  │  Public share   │─────┘        │ - builds prompt │
  │  /s/[id]        │              │ - calls Gemini  │
  └─────────────────┘              │ - writes DB     │
                                   └────────┬────────┘
                                            │
                              ┌─────────────┼─────────────┐
                              ▼             ▼             ▼
                       ┌──────────┐  ┌────────────┐  ┌─────────┐
                       │ Supabase │  │  Gemini    │  │  Google │
                       │ (PG+Auth │  │  2.5 Flash │  │  Street │
                       │ +Storage)│  │  Image     │  │  View   │
                       └──────────┘  └────────────┘  └─────────┘
```

### Auth model

- **Web** uses cookie sessions via `@supabase/ssr`. Middleware protects `(app)/*` routes.
- **Mobile** uses Supabase JS with AsyncStorage session persistence; every API call sends `Authorization: Bearer <access_token>`.
- `web/src/lib/auth.ts` accepts **either** a Bearer header **or** a cookie session and returns the same `{ userId, businessId, businessName, name, email }` shape. This dual-mode auth is the one mandatory backend extension for mobile to exist.
- RLS is the safety net, but every route handler also performs an explicit tenancy check — defense in depth.

### Why the AI is server-side only

If prompts or models lived in the mobile bundle, every prompt tweak would need an App Store re-review. By keeping all Gemini calls behind `/api/generate`, both web and mobile pick up changes instantly with zero mobile redeploy. Mobile is a thin client.

---

## 7. Product rules

- **One plan, fixed price, fixed monthly generation cap.** No tiers. All businesses get all categories.
- **Built-in categories are global.** Only the operator can add new built-in categories (one config edit in `shared/categories/` + one image file).
- **Custom categories AND custom options are per-business.** Any employee can create them; changes apply to everyone in that business.
- **Usage rolls up to the business.** Combined across all employees on the team.
- **Account creation is manual.** Businesses + employees created via the admin page. No self-serve signup. Same-day setup over the phone.
- **Generation cap resets on the 1st** of each calendar month.
- **Share links are public, revocable, and unbranded by default.**
- **Soft-delete custom options/categories** — hard-delete orphans past generations and breaks history.

---

## 8. Feature inventory

### Web dashboard

- Photo upload (file picker + drag-drop) and camera capture
- Address autocomplete → Google Street View image fetch (3 angles)
- One-click AI photo cleanup (preview → commit two-phase flow)
- One-tap AI photo enhance (sharpen/polish without re-composing)
- Category picker — 21 built-in categories across exterior, backyard/outdoor, and interior + business-custom categories
- Option picker per category with thumbnail references
- **Custom prompt** mode on any category — describe a material in plain English (with optional reference image)
- Generate button with live loading copy (`loadingCopy("Generating", elapsed)`)
- Side-by-side before/after viewer with fullscreen zoom
- Project history per business
- Per-generation share link (revocable)
- Branded before/after PDF download
- Custom material library (upload your own paver brand, shingle line, doors)
- Visibility controls — hide built-in categories or options that aren't relevant to your business
- Monthly usage view (calls used / cap, days until reset)
- Admin tooling — operator creates businesses and links employees

### iOS app (1.0.2)

- Email + password login (same Supabase project as web)
- "Try free" entry point on login screen — 3 free generations with no account
- Photo source tabs: camera, gallery, address lookup
- Bottom-sheet category/option picker (full 21-category catalog, at parity with web)
- Custom prompt panel
- Generate flow with haptics and loading-copy feedback
- Screen stays awake during a render; generation survives app backgrounding (result appears on foreground refetch)
- Cleanup modal (mirrors web)
- Enhance modal (mirrors web)
- House viewer with tap-to-fullscreen lightbox
- Projects sheet (recent projects)
- Generation strip (history within a project)
- Share actions — copy link, share-sheet, save to Photos
- Download menu (image or PDF) with sticky preference via AsyncStorage
- Profile menu (logout, business info)
- AI consent modal + privacy footer link (App Store compliance: ATT-style consent on first AI run)

### Marketing site

- Hero with try-free CTA
- Interactive demo (pre-generated category/option grid)
- Three-step "how it works"
- Photo cleanup teaser (before/after slider)
- Custom prompt teaser
- Find-by-address teaser
- Custom categories teaser
- Before-VisualBuild / After-VisualBuild copy block
- Pricing teaser → /pricing
- App Store promotion (banner, footer, nav badge, pricing callout, login callout, mobile-dashboard modal) — added 2026-05-19 to coincide with the iOS launch
- Privacy policy
- Contact page

---

## 9. Folder structure

```
visualbuild/
├── web/                            ← Next.js 16 app (production)
│   ├── src/
│   │   ├── app/
│   │   │   ├── (marketing)/        ← public pages: /, /pricing, /contact, /privacy
│   │   │   ├── (auth)/login/       ← public sign-in page
│   │   │   ├── (app)/              ← authed app, protected by middleware
│   │   │   │   ├── dashboard/      ← main configurator tool
│   │   │   │   ├── usage/          ← monthly usage view
│   │   │   │   └── categories/     ← visibility + custom options/categories
│   │   │   ├── s/[shareId]/        ← public share page
│   │   │   ├── admin/              ← operator-only admin tools
│   │   │   └── api/
│   │   │       ├── generate/                ← Gemini call + persistence
│   │   │       ├── preprocess-image/        ← cleanup preview + commit
│   │   │       ├── enhance-image/           ← photo enhance preview
│   │   │       ├── shares/                  ← create / revoke share links
│   │   │       ├── custom-options/          ← per-business custom options
│   │   │       ├── custom-categories/       ← per-business custom categories
│   │   │       ├── visibility/              ← hide/show category or option
│   │   │       ├── reference/[cat]/[opt]/   ← thumbnails for built-in options
│   │   │       ├── projects/[id]/generations/
│   │   │       ├── street-view/             ← Google Street View fetch
│   │   │       ├── places-autocomplete/     ← Google Places suggestions
│   │   │       ├── try/                     ← public no-auth demo path
│   │   │       └── admin/
│   │   ├── components/
│   │   │   ├── DashboardConfigurator.tsx
│   │   │   ├── HouseViewer.tsx
│   │   │   ├── CleanupModal.tsx
│   │   │   ├── EnhanceModal.tsx
│   │   │   ├── CustomPromptPanel.tsx
│   │   │   ├── DownloadMenu.tsx
│   │   │   ├── AppStoreBadge.tsx     ← shared App Store badge (compact/inline/badge variants)
│   │   │   ├── AppStoreBanner.tsx    ← dismissible top bar
│   │   │   ├── MobileAppPromoModal.tsx ← per-session mobile dashboard popup
│   │   │   ├── SiteNav.tsx, SiteFooter.tsx, AppNav.tsx
│   │   │   └── ...
│   │   └── lib/
│   │       ├── gemini.ts            ← Gemini wrapper (server-only)
│   │       ├── prompts/             ← per-category prompt builders
│   │       ├── pdf/                 ← branded before/after PDF builder
│   │       ├── auth.ts              ← dual-mode (cookie | Bearer) user resolver
│   │       ├── appStore.ts          ← App Store URL + storage keys
│   │       ├── useIsMobile.ts       ← matchMedia hook
│   │       ├── supabase/{client,server,admin}.ts
│   │       ├── db/{queries,types}.ts
│   │       └── street-view.ts
│   └── ...
├── mobile/                          ← Expo / React Native app (iOS live, Android built)
│   ├── app/                         ← Expo Router file-based routes
│   │   ├── _layout.tsx
│   │   ├── (auth)/                  ← login
│   │   ├── (app)/                   ← dashboard, categories, usage, projects
│   │   ├── s/                       ← public share view
│   │   ├── try.tsx                  ← 3-free-generations entry
│   │   └── index.tsx
│   ├── components/
│   │   ├── AIConsentModal.tsx       ← App Store 5.1.1(i)/5.1.2(i) compliance
│   │   ├── PhotoSourceTabs.tsx
│   │   ├── CategoryPicker.tsx
│   │   ├── HouseViewer.tsx
│   │   ├── CleanupModal.tsx
│   │   ├── EnhanceModal.tsx
│   │   ├── CustomPromptPanel.tsx
│   │   ├── GenerateButton.tsx
│   │   ├── ProjectsSheet.tsx
│   │   ├── GenerationStrip.tsx
│   │   ├── ShareActions.tsx
│   │   ├── DownloadMenu.tsx
│   │   ├── ImageLightbox.tsx
│   │   ├── AddressLookup.tsx
│   │   ├── ProfileMenu.tsx
│   │   ├── TryLockedPanel.tsx
│   │   ├── PrivacyFooterLink.tsx
│   │   └── ui/
│   ├── lib/
│   │   ├── api.ts                   ← apiFetch<T>() with Bearer token + typed responses
│   │   ├── supabase.ts              ← Supabase client + AsyncStorage session
│   │   ├── aiConsent.ts             ← persisted consent flag
│   │   ├── categoriesQuery.ts       ← React Query hooks for categories
│   │   ├── projectsQuery.ts         ← React Query hooks for projects
│   │   └── files.ts
│   ├── app.json                     ← Expo manifest (iOS bundle, Android permissions)
│   ├── eas.json                     ← EAS Build profiles
│   └── assets/
├── shared/                          ← cross-app TypeScript only
│   ├── api-types/                   ← request/response contracts per /api route
│   ├── categories/                  ← built-in CATEGORIES (single source of truth)
│   ├── db-types/                    ← Supabase-generated row types
│   ├── config/                      ← pricing.ts, contact.ts
│   └── utils/                       ← cn(), loadingCopy()
├── supabase/
│   └── migrations/                  ← versioned SQL migrations (checked in)
├── reference-images/                ← built-in reference materials (per cat/option PNG)
├── docs/
│   ├── mobile-app-plan.md
│   ├── mobile-shipping-guide.md
│   ├── web-deploy-guide.md
│   ├── app-store-description.md
│   ├── app-store-assets.md
│   └── app-store-rejection-reply.md
├── pnpm-workspace.yaml
├── package.json                     ← workspace root (convenience scripts only)
├── vercel.json                      ← monorepo wiring for Vercel
├── CLAUDE.md                        ← assistant project instructions
└── README.md
```

---

## 10. Pricing & business model

- **Flat monthly rate.** `$PLAN.monthly` per business (configured in `shared/config/pricing.ts`).
- **150 generations / month** shared across the entire team. Resets the 1st.
- **All categories included.** Every account gets every built-in plus unlimited custom.
- **No self-serve signup.** Direct founder support — contact us, get set up same-day, no annual contract.
- **Try free:** 3 generations on the login/`/try` screen with no account.

---

## 11. Workflow & common commands

From repo root (pnpm workspace):

```bash
pnpm install                # install all workspaces

pnpm web:dev                # Next.js dev server (localhost:3000)
pnpm web:build              # production build
pnpm web:lint               # eslint
pnpm web:test               # vitest API tests + Playwright e2e
pnpm web:start              # serve the production build

pnpm mobile:start           # Expo dev server (Metro)
pnpm mobile:ios             # build + run iOS simulator
pnpm mobile:android         # build + run Android emulator
```

Inside `web/`:

```bash
npm run db:types            # regenerate Supabase types into src/lib/db/types.ts
npm run build:demo          # generate the marketing demo grid
npm run gen:store-assets    # regenerate App Store screenshot assets
```

Inside `mobile/`:

```bash
npx expo start              # Metro
eas build -p ios --profile production
eas submit -p ios --latest
```

### Deploy

- **Web:** Vercel auto-deploys on push to `main`. `vercel.json` handles the monorepo (install from repo root, build `web/`). Env vars set in Vercel → Project Settings.
- **iOS:** EAS Build → EAS Submit → App Store Connect. OTA updates via `expo-updates` when only JS changes (no native diff).

---

## 12. Security & data handling

- Gemini API key (`GEMINI_API_KEY`) is server-only; never imported by any client component.
- Supabase service-role key is restricted to `web/src/lib/supabase/admin.ts` and only consumed by admin routes and the Bearer-token validation path.
- Every Supabase table has Row-Level Security; route handlers re-check tenancy.
- Anon-key Supabase client is what the mobile app and the web browser hit. RLS does the heavy lifting.
- Mobile passes the user's access-token JWT in `Authorization: Bearer …`; the server validates it via the admin client's `auth.getUser()`.
- Share links are opaque IDs (`/s/[shareId]`), revocable per-business.
- Custom-option reference images are stored in Supabase Storage namespaced by business ID — never cross-tenant.
- AI consent modal on first generation in iOS (App Store policy 5.1.1(i) / 5.1.2(i)); stored locally via `aiConsent.ts`.

---

## 13. Lead scraper (Google Maps → Sheets)

Standalone CLI in the `scraper/` workspace package — used for outreach/advertising,
not part of the customer-facing app. Given a location and business types (default:
contractor trades), it scrapes Google Maps via Playwright for name/phone/website/
address/rating, crawls each business website for a contact email, and appends the
results to a Google Sheet (service account) plus a local JSON backup.

- Run from the repo root: `pnpm scrape -- --location "Austin, TX" [--types …] [--max N]`.
- It drives a real browser, so it runs locally/on a worker — **never** on Vercel.
- Re-runs dedupe against the existing sheet rows (only net-new leads are appended).
- Setup + flags: `scraper/README.md`. Secrets live in `scraper/.env.local` (git-ignored).

---

## 14. Future ideas (not built)

- Stripe billing + self-serve signup + email invites
- Per-business branding on share pages
- Share analytics (open / click-through)
- Multi-edit chains (apply a roof and a driveway on the same image)
- Mobile push notifications
- Public API for CRM integrations
- Annual billing
- Full custom masking via SAM 2
- More built-in categories
- Multiple variants per generation
- Android App Store release

Any of these is proposed as a new stage before code lands — scope stays tight.

---

## 15. Quick links

- **iOS app on the App Store:** https://apps.apple.com/us/app/visualbuild-home-previews/id6770316632
- **Marketing site:** https://visualbuild.app
- **Privacy policy:** https://visualbuild.app/privacy
- **Support phone:** (416) 474-3996 — Mon-Fri 9am-6pm ET
- **GitHub:** NawafM2005/visual-build (private)
