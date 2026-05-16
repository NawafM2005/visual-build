# VisualBuild — Test Suite

Automated tests that mirror the test catalog in `TESTING.md`. Two runners:

| Runner | Folder | What it covers |
|---|---|---|
| Playwright | `tests/e2e/` | UI flows: dashboard, autocomplete, share, downloads, marketing, mobile |
| Vitest | `tests/api/` | API routes, RLS, storage — server-side, no browser |

## One-time setup

```bash
# 1. Install browsers Playwright will drive
npx playwright install

# 2. Copy env template and fill it in
cp .env.test.example .env.test
$EDITOR .env.test
```

You need to create three Supabase users to fully exercise the suite:

- **User A** (Business A) — primary test account
- **User B** (Business B, separate) — for cross-tenant / RLS tests
- **Admin** (email matches `ADMIN_EMAIL` in your prod env) — optional, only for admin specs

Drop their credentials into `.env.test`. Tests that depend on a user not configured will automatically skip with a clear reason.

`SUPABASE_SERVICE_ROLE_KEY` is **required** for the Vitest API tests (RLS probes, seed/cleanup). Never commit it.

## Run

```bash
# Playwright — drives a real browser. Headed (visible) by default in dev.
npm run test:e2e             # all UI tests
npm run test:e2e -- --headed # see what it's doing
npm run test:e2e auth.spec   # just one file

# Vitest — server-side API + RLS tests.
npm run test:api             # all API tests
npm run test:api -- generate # just the generate.spec file

# Everything (slow)
npm run test
```

The Playwright config will auto-start `npm run dev` on `localhost:3000` unless you set `E2E_NO_AUTOSTART=1` in `.env.test` (use this when you're already running `npm run dev` in another terminal).

## What you'll see when tests run

- Most tests log a TESTING.md ID at the start (e.g. `AUTH-001`).
- Skipped tests print a clear reason — usually missing env config or "manual-only" (see `TESTING.md` § What you MUST test yourself).
- Failures drop traces + screenshots into `playwright-report/`.

## Coverage map vs `TESTING.md`

| Section in TESTING.md | Where it lives |
|---|---|
| AUTH, MID | `tests/e2e/auth.spec.ts` |
| DASH, PROJ | `tests/e2e/dashboard.spec.ts` |
| UP | `tests/e2e/upload.spec.ts` |
| ADDR, SV | `tests/e2e/address.spec.ts` |
| CFG, VIS | `tests/e2e/configurator.spec.ts` |
| PROMPT | `tests/e2e/custom-prompt.spec.ts` |
| COPT, CCAT | `tests/e2e/customs.spec.ts` |
| GEN, HIST | `tests/e2e/generation.spec.ts` |
| CLEAN | `tests/e2e/cleanup.spec.ts` |
| SHARE, PUB | `tests/e2e/share.spec.ts` |
| PDF, IMG | `tests/e2e/download.spec.ts` |
| USE | `tests/e2e/usage.spec.ts` |
| ADM | `tests/e2e/admin.spec.ts` |
| MKT | `tests/e2e/marketing.spec.ts` |
| MOB | `tests/e2e/mobile.spec.ts` |
| SEC | `tests/e2e/security.spec.ts` |
| A11Y | `tests/e2e/a11y.spec.ts` |
| PERF | `tests/e2e/perf.spec.ts` |
| API-* | `tests/api/*.spec.ts` |
| TEN-* (RLS) | `tests/api/rls.spec.ts` |
| STO-* (storage) | `tests/api/storage.spec.ts` |
| **What you MUST test yourself** | not covered here — see `TESTING.md` |

## Reading test files

Each `test()` is named with the matching TESTING.md ID so you can grep both ways. Tests that can't be run from this environment are marked with `test.skip()` and the comment includes the reason (real device, real billing webhook, prompt-quality subjective, etc.).
