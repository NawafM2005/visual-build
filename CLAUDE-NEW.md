# CLAUDE.md — AI Home Transformation Tool (Auth + Multi-Tenant Phase)

## Where we are
The dashboard works. Users can upload a house photo, pick a category + option, and Gemini generates a believable "after" image across 6 categories (roof, driveway, front door, garage door, windows, porch). No auth, no DB — everything is in-memory.

## Where we're going (this phase)
Add the infrastructure to charge real businesses. The product becomes multi-tenant: each business has its own account, multiple employees can use it under one shared plan, generations are saved, customers get share links.

## Product rules (read before any stage)
- **One plan, fixed price, fixed monthly generation cap.** No tiers. All businesses get all categories.
- **Categories are global.** Only the operator (you) adds new categories. They appear for every business automatically.
- **Customizations are per-business, not per-employee.** Any employee in the business can hide/show categories or add custom options, and changes apply to everyone in that business.
- **Custom *options* only, not custom *categories*.** A business can add their own roof shingle option; they cannot create a brand-new category.
- **Usage rolls up to the business.** If employee A generates 10 images and employee B generates 5, the business has used 15.
- **Account creation is manual.** You create businesses + employees via an admin page. No self-serve sign-up.
- **Generation cap resets on the 1st of each calendar month.**
- **Share links are public, revocable, and unbranded by default** (later you can add per-business branding).

## Tech additions for this phase
- **Supabase**: auth, Postgres, storage. One service for everything.
- **`@supabase/ssr`** for Next.js server-side auth integration
- **Row-Level Security (RLS)** policies on every table so businesses can never see each other's data
- All AI generation routes already exist; they get auth + persistence wrappers

## Folder additions
```
src/
  app/
    (auth)/login/         ← public sign-in page
    (app)/                ← authed routes group, protected by middleware
      dashboard/          ← existing dashboard (to be refactored)
      usage/              ← new
      categories/         ← new
    s/[shareId]/          ← public share page (NOT in (app) group)
    admin/                ← your private admin tools
    api/
      generate/           ← existing, gets auth + persistence
      shares/             ← new
      custom-options/     ← new
  lib/
    supabase/
      client.ts           ← browser client
      server.ts           ← server client
      admin.ts            ← service-role client (admin routes only)
    db/                   ← typed query helpers per table
```

## How to use this file
You are Claude Code. Execute **one stage at a time**. After finishing a stage:
1. Self-check against "Done when".
2. Update **Current stage** below.
3. **Stop and wait** for the user to say "next stage."

If a stage's check fails, fix it before marking complete. Don't combine stages. Don't skip ahead.

## Current stage
**Stage 1 — Not started**

---

## Stage 1 — Supabase project + auth scaffold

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
- No DB tables exist yet — that's Stage 2.

---

## Stage 2 — Database schema + RLS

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

## Stage 3 — App shell with tabs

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

## Stage 4 — Persist projects + generations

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

## Stage 5 — Usage tab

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

## Stage 6 — Categories tab (visibility + custom options)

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

## Stage 7 — Custom options work in the generation pipeline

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

## Stage 8 — Share links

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

## Stage 9 — Admin tooling for the operator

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

## Stage 10 — Polish + deployment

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

## Out of scope for this phase (do NOT build, but valid future stages)
- Stripe billing + automated plan management
- Self-serve sign-up + email verification
- Email invites for employees (still manual creation)
- Per-business branding on share pages (logo, colors)
- Share page analytics (views, time-on-page, geographic)
- Webhooks for Stripe events
- Custom *categories* (currently only custom *options*)
- Per-employee permissions / roles
- Multi-edit chains (apply roof + driveway + door to one photo)
- Mobile native apps
- API access for contractors who want to embed
- Annual billing + discounts

When the user requests one of these, propose adding it as a new stage before writing code.

---

## Working principles
- **RLS is your safety net, not your only guard.** Always also check tenancy in route handlers — defense in depth.
- **Never use the service-role key outside `src/lib/supabase/admin.ts`** and never import that file into a client component.
- **Migrations are checked in.** No DB changes via the dashboard SQL editor without a corresponding migration file.
- **The static config (`CATEGORIES`) is still the source of truth for built-in categories.** Custom options layer on top, never replace.
- **Soft-delete custom options.** Hard-deleting orphans past generations and breaks history.
- **Ask before guessing.** If a stage's requirement is ambiguous, stop and surface the question.
