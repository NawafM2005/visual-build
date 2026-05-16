# Web deployment guide (Vercel)

Quick checklist for getting the Next.js app live and keeping the mobile
client pointed at it.

## One-time setup (already done in this repo)

- Monorepo lives under `web/`, `mobile/`, `shared/` at the root.
- `pnpm-workspace.yaml` defines all three.
- Vercel project's **Root Directory** must be set to `web` (Settings →
  General → Root Directory). Without this the build can't find
  `package.json`.

## Required environment variables

See [`web/.env.example`](../web/.env.example) for the exact list. The
short version:

| Var | Where | What |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel: All | `https://xxxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel: All | anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel: All | **secret** — service-role key |
| `GEMINI_API_KEY` | Vercel: All | Google GenAI key (image edits + cleanup) |
| `GOOGLE_MAPS_API_KEY` | Vercel: All | Places autocomplete + Street View |
| `ADMIN_EMAIL` | Vercel: All | operator email (optional) |

Set all of these in **Vercel → Project → Settings → Environment Variables**
for **Production, Preview, and Development**.

## Build settings

- **Framework Preset**: Next.js (auto-detected)
- **Build Command**: `next build` (default)
- **Install Command**: `pnpm install --frozen-lockfile`
- **Output Directory**: `.next` (default)
- **Node Version**: 20.x or 22.x

pnpm-workspace.yaml at the repo root means Vercel installs all workspace
deps but only builds `web/`.

## Apply any pending migrations

Before deploying a new build that depends on a schema change, run the
migration in the Supabase dashboard SQL editor. Recent ones:

- `supabase/migrations/20260516000001_custom_category_is_hidden.sql` —
  adds `is_hidden` column to `custom_categories` (powers the hide-toggle
  in /categories management).

```sql
alter table custom_categories
  add column if not exists is_hidden boolean not null default false;
```

If you forget, the hide toggle silently no-ops (the screen still loads
because the mobile + web queries default the field to false).

## API surface the mobile app depends on

The mobile app calls these routes — keep them backward-compatible:

| Method | Path | Used by |
|---|---|---|
| POST | `/api/generate` | Generation flow |
| POST | `/api/preprocess-image/preview` | Cleanup modal |
| POST | `/api/preprocess-image/commit` | Cleanup modal |
| GET | `/api/projects` | Projects sheet list |
| GET | `/api/projects/[id]/generations` | Generation strip |
| DELETE | `/api/projects/[id]` | Delete project |
| PATCH | `/api/projects/[id]` | Rename project |
| DELETE | `/api/generations/[id]` | Delete one variant |
| GET | `/api/generations/[id]/pdf` | PDF download |
| POST | `/api/shares` | Create share |
| DELETE | `/api/shares/[id]` | Revoke share |
| GET | `/api/usage` | Profile menu + Usage tab |
| GET | `/api/custom-options` | Custom-option thumbnails in picker |
| POST/DELETE | `/api/custom-options[/id]` | CRUD |
| POST/DELETE | `/api/custom-categories[/id]` | CRUD |
| POST | `/api/visibility/category` | Hide built-in cat |
| POST | `/api/visibility/option` | Hide built-in option |
| POST | `/api/visibility/custom-category` | Hide custom cat |
| GET | `/api/reference/[category]/[option]` | Built-in thumbnails |
| POST | `/api/places-autocomplete`, `/api/street-view` | Address lookup |
| POST | `/api/try`, `/api/try/cleanup`, `/api/try/places-autocomplete`, `/api/try/street-view` | /try unauthed flow |

All authed routes accept either a cookie session **or** an
`Authorization: Bearer <jwt>` header (see `web/src/lib/supabase/server.ts`).
The mobile app uses Bearer; the web app uses cookies.

## After deploy

Smoke test:
1. Visit `/` — marketing page renders.
2. Sign in with a real contractor account — `/dashboard` loads.
3. Generate one variant.
4. Open `/api/usage` while signed in via dev tools — JSON response.

If anything 500s, check Vercel function logs for the Gemini key or
Supabase env vars not being set.

## Mobile app's API base URL

The mobile app reads `EXPO_PUBLIC_API_BASE_URL` from `mobile/.env.local`
(dev) or from EAS env vars (prod). After your first prod deploy, update
the prod base URL via:

```sh
cd mobile
eas env:create production EXPO_PUBLIC_API_BASE_URL=https://your-vercel-domain.com
```

Then re-build with `eas build --platform all --profile production`.
