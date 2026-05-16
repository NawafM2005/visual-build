# VisualBuild

AI home transformation tool for contractors. Monorepo containing:

- **`web/`** — Next.js 15 web app (production). See [web/README.md](web/README.md).
- **`mobile/`** — React Native (Expo) mobile app. *(in development — see [docs/mobile-app-plan.md](docs/mobile-app-plan.md))*
- **`shared/`** — TypeScript types, configs, and utilities shared across both apps.
- **`supabase/`** — versioned database migrations.
- **`reference-images/`** — built-in reference materials for AI image edits.
- **`docs/`** — design notes and planning docs.

## Workspace setup

This is a pnpm workspace. Install pnpm globally (`npm i -g pnpm` or `corepack enable`), then:

```bash
pnpm install
```

## Common commands

```bash
pnpm web:dev          # run Next.js dev server
pnpm web:build        # production build
pnpm web:lint         # eslint
pnpm web:test         # api + e2e tests
pnpm mobile:start     # Expo dev server (when mobile/ is scaffolded)
pnpm mobile:ios       # run on iOS Simulator
pnpm mobile:android   # run on Android Emulator
```

## Vercel deploy

`vercel.json` at the repo root handles the monorepo wiring — Vercel installs from root (so the workspace + `shared/` resolves) and builds `web/`. **No dashboard "Root Directory" change needed**; leave it set to the repo root.

All required env vars are listed in [`web/.env.example`](web/.env.example) — set the same keys in Vercel → Project → Settings → Environment Variables for Production + Preview + Development.

See [`docs/web-deploy-guide.md`](docs/web-deploy-guide.md) for the full guide.
