# Mobile App Plan: React Native (Expo) sharing backend with the existing Next.js web app

> Status: planning · Owner: Nawaf · Created: 2026-05-15

## Context

We want a mobile-native version of the existing contractor tool — same product (upload house photo, pick upgrade, AI-generated "after"), same Supabase backend, same Gemini pipeline, same business/employee model. Native gives us camera access, App Store/Play Store distribution, push notifications later, and a "real app" feel that contractors expect on phones.

**The non-negotiable**: when we change a Gemini prompt or swap a model, both web and mobile must pick it up with zero mobile redeploy. The only way to guarantee that is to keep **all AI logic server-side** — mobile is a thin client that calls the same `/api/*` routes web does. Mobile never imports `@google/genai` and never sees `GEMINI_API_KEY`.

**Locked decisions**:
- Stack: **Expo SDK + Expo Router + NativeWind** (Tailwind classes on RN), Supabase JS + AsyncStorage.
- App **opens to login**. No `/`, `/pricing`, `/contact` on mobile. Logged-out users see a small landing with two CTAs: "Sign in" and "Try free without signup" → routes into `/try`.
- Ship target: **full App Store + Play Store submission** (not TestFlight-only).

---

## Architecture

### Monorepo layout
```
visualbuild/
├── web/                       ← existing Next.js app, moved from repo root
├── mobile/                    ← new Expo app
├── shared/
│   ├── api-types/             ← request/response shapes per API route
│   ├── categories/            ← built-in CATEGORIES config (pure data)
│   ├── db-types/              ← Supabase generated row/insert/update types
│   ├── config/                ← pricing.ts, contact.ts
│   └── utils/                 ← cn(), loadingCopy()
├── supabase/                  ← migrations (unchanged location)
├── reference-images/          ← built-in reference materials (unchanged location)
├── pnpm-workspace.yaml
└── package.json               ← workspace root only (no app code)
```

### Why this split
- **`shared/` is consumed by TypeScript path aliases** (`@shared/*` → `../shared/*`), not a published npm package. Both `web/tsconfig.json` and `mobile/tsconfig.json` add the same `paths` entry. Metro is configured with `watchFolders: ["../shared"]` so hot-reload picks up edits. No versioning, no `npm publish`, no scope juggling.
- **Prompts stay in `web/src/lib/prompts/`** — mobile doesn't build prompts because it doesn't call Gemini directly. Server change in prompts → mobile gets the new behavior on next request, automatically.
- **Categories config moves to `shared/`** because both apps need to render the list. The web app reads reference images off disk (`reference-images/<cat>/<opt>/image.png`); mobile gets the same image via the existing `GET /api/reference/[category]/[option]` route. We refactor `categories.ts` so each option exposes a stable `key` (`"roof/asphalt-black"`) and a `referenceUrl(apiBase)` helper.
- **DB types are auto-generated from Supabase CLI** — keeping them in `shared/` means a single regeneration command updates both apps.

### Auth model (web + mobile against same Supabase)
- Web: cookie-based session via `@supabase/ssr` (unchanged).
- Mobile: `supabase.auth` with `AsyncStorage` for session persistence. Mobile sends `Authorization: Bearer <access_token>` on every API call.
- API routes: `web/src/lib/auth.ts` is extended to accept **either** a Bearer token **or** a cookie session. Falls back to cookies if no header present. This is the one mandatory backend change for mobile to exist.

### What stays single-source-of-truth on the server
- All Gemini calls (`web/src/lib/gemini.ts`) — mobile never imports.
- All prompts (`web/src/lib/prompts/*`) — mobile never imports.
- All Supabase admin/service-role logic (`web/src/lib/supabase/admin.ts`) — mobile never imports.
- Rate limiting (monthly cap) — enforced in API route, not on client.

---

## Stages

### Stage 1 — Monorepo restructure (web stays green)
**Goal**: Move the existing Next.js code into `web/` without breaking the live Vercel deploy.

- Add `pnpm-workspace.yaml` listing `web`, `mobile`, `shared`.
- Mass `git mv` every file currently at root **except** `supabase/`, `reference-images/`, `.git/`, and the new workspace root files, into `web/`.
- Root `package.json`: workspaces-only manifest; no deps, no scripts beyond convenience aliases (`pnpm web:dev`, `pnpm mobile:dev`).
- Update Vercel project settings → **Root Directory = `web`**, then preview-deploy to confirm.
- Verify `pnpm --filter web build`, `pnpm --filter web lint`, `pnpm --filter web tsc --noEmit` all pass.

**Touch**: file moves + 2 new tiny config files. No code changes.

### Stage 2 — Extract shared types & data
**Goal**: Pure data/types live in `shared/`.

- `web/src/lib/db/types.ts` → `shared/db-types/index.ts`.
- `web/src/lib/categories.ts` → `shared/categories/index.ts`. Refactor each option:
  - `referencePath: "reference-images/roof/asphalt-black/image.png"` → `key: "roof/asphalt-black"`.
  - Add helper `referenceUrl(apiBase: string, categoryId: string, optionId: string)` returning `${apiBase}/api/reference/${categoryId}/${optionId}`.
  - Web code that previously read from disk now uses `key` to build the disk path; mobile uses the URL helper.
- `web/src/lib/pricing.ts`, `web/src/lib/contact.ts` → `shared/config/`.
- `web/src/lib/utils.ts` (`cn`, `loadingCopy`) → `shared/utils/index.ts`. The `cn()` clsx wrapper is portable; NativeWind also uses clsx.
- Add `"@shared/*": ["../shared/*"]` to `web/tsconfig.json` paths.
- Find-replace all `@/lib/categories` → `@shared/categories`, `@/lib/db/types` → `@shared/db-types`, `@/lib/pricing` → `@shared/config/pricing`, etc.
- `pnpm --filter web build` clean.

**Critical files**:
- `web/src/lib/categories.ts`, `web/src/lib/db/types.ts`, `web/src/lib/pricing.ts`, `web/src/lib/contact.ts`, `web/src/lib/utils.ts`
- `web/tsconfig.json`
- New: `shared/{categories,db-types,config,utils}/index.ts`, `shared/tsconfig.json`

### Stage 3 — Shared API contracts
**Goal**: Every `/api/*` route has a typed request/response in `shared/api-types/`. Both server handler and client caller import from the same file. Mismatches become compile errors.

Pattern per route:
```ts
// shared/api-types/generate.ts
export type GenerateRequest = {
  imageUrl: string;
  categoryId: string;
  optionId: string;
  projectId?: string;
  freeformPrompt?: string;
};
export type GenerateResponse = {
  generationId: string;
  imageUrl: string;
  usedBackupModel: boolean;
};
export type ApiError = { error: string };
```

Refactor all 22 routes (generate, preprocess-image/{preview,commit}, generations/[id], projects/[id], projects/[id]/generations, shares + shares/[id], custom-categories + custom-categories/[id], custom-options + custom-options/[id], visibility/{category,option}, street-view, places-autocomplete, admin/businesses, admin/employees, try, try/cleanup, try/places-autocomplete, try/street-view, reference/[category]/[option]) and refactor matching `fetch()` calls in `web/src/components/`.

**Why now, not after mobile starts**: catches contract bugs in web first, before mobile has copies of the same fetch calls drifting.

### Stage 4 — Bearer-token auth on API routes
**Goal**: Mobile can call the same `/api/*` routes web does, using a JWT in the `Authorization` header instead of a cookie.

In `web/src/lib/auth.ts` (currently uses `createClient()` server + cookies):
```ts
export async function getCurrentUser() {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const jwt = authHeader.slice(7);
    const admin = createAdminClient();
    const { data: { user }, error } = await admin.auth.getUser(jwt);
    if (!error && user) return resolveBusinessContext(user.id);
  }
  // existing cookie-based path
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  return resolveBusinessContext(user.id);
}
```
- `resolveBusinessContext` is the existing query that joins `business_users` → `businesses`.
- Both code paths return the same shape.
- Manual verification: existing web login + dashboard still works; `curl -H "Authorization: Bearer $JWT" https://.../api/usage` returns 200 with no cookies.

**Critical file**: `web/src/lib/auth.ts`.

### Stage 5 — Expo app scaffold
**Goal**: `mobile/` boots on iOS Simulator + Android Emulator with navigation, styling, and Supabase wired.

- `pnpm create expo@latest mobile --template default` (SDK 54+).
- Add Expo Router (`expo-router`), NativeWind v4 (`nativewind`, `tailwindcss`).
- `mobile/metro.config.js`: extend `getDefaultConfig()` with `config.watchFolders = [path.resolve(__dirname, '../shared')]` and `config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules'), path.resolve(__dirname, '../node_modules')]`.
- `mobile/tsconfig.json` paths: `"@shared/*": ["../shared/*"]`.
- Install: `@supabase/supabase-js`, `@react-native-async-storage/async-storage`, `expo-image-picker`, `expo-image`, `expo-linking`, `@tanstack/react-query`, `@gorhom/bottom-sheet`, `react-native-reanimated`.
- `mobile/lib/supabase.ts`:
  ```ts
  export const supabase = createClient(URL, ANON_KEY, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
  });
  ```
- `mobile/lib/api.ts` — `apiFetch<T>(path, init)` that:
  - Pulls `access_token` from `supabase.auth.getSession()`.
  - Sets `Authorization: Bearer <token>` automatically.
  - Prepends `process.env.EXPO_PUBLIC_API_BASE_URL`.
  - Returns typed `T` from `@shared/api-types/*` (caller passes the type param).
- Initial routes: `mobile/app/_layout.tsx` (root), `mobile/app/(auth)/login.tsx` (placeholder), `mobile/app/(app)/_layout.tsx` (session gate), `mobile/app/(app)/dashboard.tsx` (placeholder).

**Verification**: `pnpm --filter mobile start` → press `i` (iOS) and `a` (Android). Placeholder dashboard renders with NativeWind styles applied.

### Stage 6 — Auth flow
**Goal**: Login screen that uses the same Supabase project as web. Session persists across app restarts.

- `mobile/app/(auth)/login.tsx` — email + password form, `supabase.auth.signInWithPassword(...)`, on success `router.replace("/(app)/dashboard")`.
- `mobile/app/(app)/_layout.tsx` — listens to `supabase.auth.onAuthStateChange`. No session → redirect `/login`.
- Logout in header → `supabase.auth.signOut()`.
- "Try free" CTA on login screen routes to `/try`.

**Verification**: log in as a real contractor user → dashboard. Force-quit + reopen → still logged in. Log out → back to login.

### Stage 7 — Dashboard screen (the hero feature)
**Goal**: Photo picker → category/option picker → generate → before/after viewer. Matches the web mobile layout 1:1 (image takes ~65% vertical; configurator docks bottom; tap-to-fullscreen on either side of before/after).

Components:
- `mobile/components/ImagePicker.tsx` — `expo-image-picker` with camera + gallery options; uploads to Supabase Storage via the existing `/api/preprocess-image/preview` or direct storage endpoint (whichever web uses now).
- `mobile/components/CategoryPicker.tsx` — uses `@gorhom/bottom-sheet`. Mirrors `DashboardConfigurator.tsx`'s mobile shape: tab bar of category names, scrollable options grid, "Custom prompt" tab.
- `mobile/components/HouseViewer.tsx` — two `Pressable` side-by-side (before / after), each opens a fullscreen modal with `expo-image` zoom. **No swipe gesture** — matches web.
- `mobile/components/GenerateButton.tsx` — full-width primary CTA; while pending, shows `loadingCopy("Generating", elapsed)` from `@shared/utils`.
- `mobile/app/(app)/dashboard.tsx` — composes the above, manages local state, calls `apiFetch<GenerateResponse>("/api/generate", {...})`.

**Verification**: end-to-end on physical iPhone and Android: pick photo from gallery → choose roof/asphalt-black → tap Generate → after image lands in ~25–60s. Backup-model toast fires when Pro is busy.

### Stage 8 — Cleanup modal + custom prompt
**Goal**: Mirror `CleanupModal.tsx` phases and the custom-prompt freeform mode.

- `mobile/components/CleanupModal.tsx` — phases intro → running → preview → committing; calls `POST /api/preprocess-image/preview` then `POST /api/preprocess-image/commit`. Uses `loadingCopy("Cleaning up", elapsed)`.
- `mobile/components/CustomPromptPanel.tsx` — text input + optional reference image picker; submits via `POST /api/generate` with `freeformPrompt`.

### Stage 9 — Categories management screen
**Goal**: Mirror `/categories` — toggle visibility on built-in categories/options, create/delete custom ones.

- `mobile/app/(app)/categories.tsx`
- Uses: `POST /api/visibility/category`, `POST /api/visibility/option`, `POST /api/custom-categories`, `DELETE /api/custom-categories/[id]`, `POST /api/custom-options`, `DELETE /api/custom-options/[id]`.
- Custom-option image upload via `expo-image-picker` then `multipart/form-data` to existing endpoint (no API change).

### Stage 10 — Usage, share view, /try
**Goal**: Three smaller screens batched.

- `mobile/app/(app)/usage.tsx` — fetches monthly usage, renders progress bar + per-employee breakdown + reset countdown.
- `mobile/app/s/[shareId].tsx` — **public** route (outside `(app)` group), no auth, renders before/after for a share link. Deep-linkable via `expo-linking` so a `visualbuild://s/<id>` URL or universal-link opens directly into this screen.
- `mobile/app/(public)/try.tsx` — free-trial flow. The web `/try` uses a `vb_try_count` cookie for the 3-action budget. Mobile alternative: store the count in `AsyncStorage` AND send it as a `Cookie: vb_try_count=N` header on each call so the server enforcement logic is unchanged. The server already trusts the cookie value (low-stakes anonymous trial); we accept the same trust model for the mobile header.

### Stage 11 — Admin screen (optional, ship if time permits)
**Goal**: `/admin` parity for operator use only.

- `mobile/app/(app)/admin.tsx` — visible only if signed-in user's email matches `EXPO_PUBLIC_ADMIN_EMAIL`. Lists businesses + members + monthly usage. Read-only at first; create-business / add-employee can be web-only.

### Stage 12 — Polish, build, App Store + Play Store submission
**Goal**: Ship 1.0 to public stores.

- Assets: `mobile/assets/icon.png` (1024×1024), `splash.png`, adaptive Android icon. Designed in Figma; budget half a day.
- `mobile/app.config.ts` — bundle identifier `com.visualbuild.app` (or actual brand), version 1.0.0, scheme `visualbuild`, `EXPO_PUBLIC_API_BASE_URL=https://yourdomain.com`.
- `mobile/eas.json` — `development`, `preview`, `production` profiles. `production` builds release-signed binaries.
- `eas build --platform all --profile production` → produces .ipa and .aab.
- **App Store Connect**: create app record, fill privacy nutrition label, screenshots (6.7", 6.5", 5.5" iPhone + iPad if supported), description, keywords, privacy policy URL (host on web app), reviewer credentials (provide a demo contractor account — they will sign in).
- **Play Console**: create app, content rating questionnaire, data safety form, screenshots, store listing.
- `eas submit --platform ios` and `eas submit --platform android`.
- Review: iOS typically 1–3 days now; Android Internal track minutes, production track a few days. Common rejection reasons for this kind of app: missing demo credentials (we provide them), unclear data usage (we list "photos uploaded for AI processing" in privacy form).

---

## Critical files index

**Modified**:
- `web/src/lib/auth.ts` — Bearer token support (Stage 4).
- `web/tsconfig.json` — `@shared/*` path alias (Stage 2).
- `web/src/lib/categories.ts` → moves to `shared/categories/index.ts`, refactored to `key` + `referenceUrl` (Stage 2).
- `web/src/lib/db/types.ts`, `pricing.ts`, `contact.ts`, `utils.ts` → move to `shared/` (Stage 2).
- All 22 `web/src/app/api/**/route.ts` files — adopt `@shared/api-types/*` (Stage 3).

**New**:
- `pnpm-workspace.yaml`, root `package.json` (Stage 1).
- `shared/{categories,db-types,config,utils,api-types}/index.ts` (Stages 2 & 3).
- Entire `mobile/` tree (Stages 5–12), key files: `mobile/app.config.ts`, `mobile/metro.config.js`, `mobile/tailwind.config.js`, `mobile/lib/supabase.ts`, `mobile/lib/api.ts`, `mobile/app/_layout.tsx`, `mobile/app/(auth)/login.tsx`, `mobile/app/(app)/_layout.tsx`, `mobile/app/(app)/dashboard.tsx`, plus `categories.tsx`, `usage.tsx`, `try.tsx`, `s/[shareId].tsx`.

---

## Verification

Per-stage:
1. Stage 1: `pnpm --filter web build` clean **and** Vercel preview deploy succeeds with new root dir.
2. Stage 2: same as 1, plus `pnpm --filter web tsc --noEmit` clean.
3. Stage 3: all client `fetch()` calls type-check against `@shared/api-types/*`.
4. Stage 4: web login still works (cookie path); `curl -H "Authorization: Bearer $JWT" /api/usage` returns 200.
5. Stage 5: Expo app launches on iOS Simulator and Android Emulator.
6. Stage 6: real-user login → dashboard; restart app → still logged in; logout → back to login.
7. Stage 7: end-to-end generation on physical iPhone + Pixel (real device, real Gemini call).
8. Stages 8–11: each screen smoke-tested on device.
9. Stage 12: TestFlight invite installs cleanly; Play Internal track installs cleanly; production submission accepted.

End-to-end: change a prompt in `web/src/lib/prompts/roof.ts`, push to Vercel. Without redeploying mobile, generate a new "roof / asphalt-black" from the iPhone app — the new prompt is in effect.

---

## Risks

- **Vercel root-directory change** must land in the same commit as the file moves, otherwise the next deploy 404s. Use a preview deploy on a non-prod branch first.
- **Metro + workspace resolution**: occasionally finicky with hoisted `node_modules`. Expo SDK 49+ handles this well with `watchFolders`. Fallback if we hit weirdness: tell Metro to bundle `shared` as if it lives inside `mobile/` via `extraNodeModules`. Worst case: copy `shared/` into `mobile/shared/` at build time (15-line `predev` script).
- **Bearer-token auth regression on web**: the cookie path must be untouched. Manual web smoke test after Stage 4.
- **`/try` cookie compatibility on mobile**: RN's fetch does **not** persist cookies automatically. We send `Cookie: vb_try_count=N` explicitly from the mobile client using AsyncStorage as the source. Server expects this header; no server change required.
- **App Store rejection**: common on first submission. Likely flags for this app: contractor-only login (provide demo credentials in App Store Connect "App Review Information"), missing privacy policy URL (host one on the web app at `/privacy`), photo-upload data flow (declare in privacy nutrition label). Budget one rejection cycle.
- **Asset design time**: app icon + splash + screenshots will take half a day with a designer (or longer DIY). Don't underestimate.

## Out of scope (for v1.0)

- Push notifications (Expo Notifications — easy add for v1.1).
- In-app purchase / Stripe integration (web doesn't have this either).
- Per-business branding on share screens (not yet on web).
- Offline mode — app requires connectivity; AI is server-side anyway.
- Background image upload — synchronous uploads only in v1.
