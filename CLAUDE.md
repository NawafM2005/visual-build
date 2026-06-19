# CLAUDE.md — AI Home Transformation Tool

## Project overview
A web app where contractors upload a photo of a customer's house, pick an upgrade (e.g. "charcoal asphalt roof", "brick paver driveway"), and see an AI-generated "after" photo. Multi-tenant with Supabase auth, per-business data isolation, persistence, custom options, custom categories, share links, before/after PDF download, and admin tooling.

## Tech stack
- **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui**
- **Gemini 2.5 Flash Image** ("Nano Banana") via `@google/genai` for image editing
- **Supabase** — auth, Postgres, storage. `@supabase/ssr` for Next.js server-side auth
- **Row-Level Security (RLS)** on every table so businesses can never see each other's data
- **Local filesystem** for built-in reference images (committed to repo)
- Deployed to **Vercel** with custom domain

## Product rules
- **One plan, fixed price, unlimited generations (fair use).** No tiers. All businesses get all categories. There is an invisible server-side fair-use ceiling (`PLAN.fairUseCap`, currently 200/mo) for abuse protection only — it is never surfaced in the UI and honest usage never reaches it.
- **2-week free trial.** Copy-only (`PLAN.trialDays`); not tracked per-business — manual onboarding handles it. Billing is out-of-band.
- **Built-in categories are global.** Only the operator adds new built-in categories.
- **Custom categories AND custom options are per-business.** Any employee can create them; changes apply to everyone in that business.
- **Usage rolls up to the business.** Combined across all employees.
- **Account creation is manual.** Businesses + employees created via admin page. No self-serve sign-up.
- **Share links are public, revocable, and unbranded by default.**

## How the AI works
The model takes the user's house photo + a reference image of the desired material + a text prompt. It edits the house photo to apply the material from the reference. Built-in reference images live in `reference-images/<category>/<option-id>/image.png`; custom-option references live in Supabase Storage under `custom-references/<business-id>/<custom-option-id>.jpg`.

Each category has its own strict-scope prompt template that explicitly calls out what counts as "the thing to edit" and which visually-confusable surfaces to leave alone. Templates are composed from a shared "frame" (dimension lock, aspect ratio, photoreal lighting) plus per-category rules. Custom categories use a generic builder fed the business-supplied target/preserve hints. The user can also pick "Custom prompt" on any category to type a freeform material description (with optional reference image).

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
    s/[shareId]/                 ← public share page
    admin/                       ← operator-only admin tools
    api/
      generate/                  ← Gemini call + persistence
      shares/                    ← create / revoke share links
      custom-options/            ← per-business custom options
      custom-categories/         ← per-business custom categories
      visibility/                ← hide/show category or option
      reference/[category]/[option]/  ← thumbnails for built-in options
      projects/[id]/generations/ ← per-project history
      admin/                     ← admin-only routes
  components/
    ImageUploader.tsx
    HouseViewer.tsx
    Configurator.tsx              ← marketing demo only
    DashboardConfigurator.tsx     ← authed dashboard
    CustomPromptPanel.tsx
    GenerateButton.tsx
    SiteNav.tsx, SiteFooter.tsx
    PricingCard.tsx, AddOnCard.tsx
    ShareImageViewer.tsx
  lib/
    categories.ts                 ← built-in CATEGORIES config (source of truth)
    gemini.ts                     ← Gemini wrapper
    prompts/                      ← per-category prompt builders
    pdf/                          ← before/after PDF builder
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

## Working principles
- **Don't over-engineer.** Keep scope tight.
- **Server-side AI calls only.** The Gemini API key never touches the client. Same for Supabase service-role key — lives only in `src/lib/supabase/admin.ts`, never imported into client components.
- **`CATEGORIES` config is the source of truth for built-in categories.** Adding a new built-in option is one config edit + one image file. Custom options/categories layer on top in the database.
- **Test the AI quality early and often.** If outputs degrade after a prompt change, roll back via `PROMPT_LIBRARY_VERSION` + git history.
- **RLS is your safety net, not your only guard.** Always also check tenancy in route handlers — defense in depth.
- **Migrations are checked in.** No DB changes via the dashboard SQL editor without a corresponding migration file.
- **Soft-delete custom options/categories.** Hard-deleting orphans past generations and breaks history.
- **Be honest about limits.** If a task is unclear, stop and ask before guessing.

## Future ideas (not built)
Stripe billing, self-serve sign-up, email invites, per-business branding on share pages, share analytics, multi-edit chains, mobile native apps, public API, annual billing, full custom masking (SAM 2), more built-in categories, multiple variants per generation. Propose adding any of these as a new stage before writing code.
