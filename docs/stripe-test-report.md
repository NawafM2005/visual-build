# Stripe / Billing — Test Report

**Result: 51/51 passing** · run `2026-06-23` · `vitest 4.1.6`
Suite duration ~7.3s. Migrations 000001/000002/000003 applied; dev server + real Supabase.

How to reproduce:
```
# unit (no server needed)
pnpm --filter web exec vitest run tests/unit
# full suite (needs dev server + .env.test/.env.local + Stripe test keys)
pnpm --filter web exec vitest run tests/unit \
  tests/api/stripe-webhook.spec.ts \
  tests/api/stripe-webhook-integration.spec.ts \
  tests/api/billing-enforcement.spec.ts
```

Layers:
- **Unit (white-box)** — pure logic + webhook handler with mocked Stripe/DB. Deterministic, no network.
- **API contract (black-box)** — HTTP against the running server, no Stripe keys needed.
- **Signed E2E (integration)** — real Stripe-signed events → running server → real DB row changes.
- **Enforcement (integration)** — seed billing state in DB, hit real generate/cleanup APIs.

---

## 1. Unit — billing access logic (`tests/unit/billing.spec.ts`) — 15 ✓
Pure functions `accessState` / `hasActiveAccess` / `trialDaysLeft`, "now" frozen via fake timers.

| # | Test | Params | Expected | Result |
|---|---|---|---|---|
| 1 | active overrides trial date | status=active, end=future/past/null | `active` | ✓ |
| 2 | canceled overrides trial date | status=canceled, end=future/null | `canceled` | ✓ |
| 3 | trial in window | status=trialing, end=+1d / +1ms | `trialing` | ✓ |
| 4 | trial past | status=trialing, end=−1ms / −1d | `expired` | ✓ |
| 5 | **boundary** end == now | status=trialing, end=now | `expired` (strict `<`) | ✓ |
| 6 | trial end null/undefined | status=trialing, end=null/undef | `expired` | ✓ |
| 7 | missing status defaults | status=undef/null, end=±  | trialing/expired | ✓ |
| 8 | unknown status defensive | status="past_due", end=±  | not auto-granted | ✓ |
| 9 | malformed date string | end="not-a-date" | `expired` (NaN) | ✓ |
| 10 | hasActiveAccess true | active / in-window trial | `true` | ✓ |
| 11 | hasActiveAccess false | expired / canceled / empty | `false` | ✓ |
| 12 | **fails closed** | empty object | `false` | ✓ |
| 13 | trialDaysLeft zero | null / undefined / past / now | `0` | ✓ |
| 14 | trialDaysLeft ceil | +1h→1, +1d→1, +1d1h→2, +14d→14 | ceil rounding | ✓ |
| 15 | trialDaysLeft never negative | end=−100d | `0` | ✓ |

## 2. Unit — webhook handler, mocked deps (`tests/unit/stripe-webhook.spec.ts`) — 21 ✓
`POST` driven directly; signature verify + service-role DB mocked; asserts exact write.

| # | Test | Params | Expected | Result |
|---|---|---|---|---|
| 1 | missing webhook secret | env unset | 500, no write | ✓ |
| 2 | missing signature header | no `stripe-signature` | 400 | ✓ |
| 3 | bad signature | constructEvent throws | 400, no write | ✓ |
| 4 | checkout completed (sub) | client_reference_id+cus+sub | update biz → active + ids | ✓ |
| 5 | expanded objects | customer/sub as `{id}` | ids extracted | ✓ |
| 6 | checkout no client_ref | client_reference_id=null | no write, 200 | ✓ |
| 7 | checkout mode=payment | mode≠subscription | ignored, 200 | ✓ |
| 8–14 | subscription.updated mapping | active/trialing→active; past_due/unpaid/canceled/incomplete_expired/paused→canceled | by sub id | ✓ |
| 15 | subscription.deleted | object.id=sub | canceled by sub id | ✓ |
| 16 | invoice.payment_failed | customer=cus | canceled by cust id | ✓ |
| 17 | invoice.paid | customer=cus | active by cust id | ✓ |
| 18 | invoice no customer | customer=null | no write, 200 | ✓ |
| 19 | unknown event type | type=charge.refunded | 200 no-op | ✓ |
| 20 | DB error during handle | db returns error | still 200 (logged) | ✓ |
| 21 | idempotent redelivery | same event ×2 | same write ×2, both 200 | ✓ |

## 3. API — webhook contract, black-box HTTP (`tests/api/stripe-webhook.spec.ts`) — 4 ✓

| # | Test | Request | Expected | Result |
|---|---|---|---|---|
| 1 | endpoint exists | POST `{}` | not 404 | ✓ |
| 2 | unsigned rejected | POST no signature | never 2xx (400/500) | ✓ |
| 3 | forged sig rejected | POST bogus signature | never 2xx (400/500) | ✓ |
| 4 | method guard | GET | 405 | ✓ |

## 4. API — signed E2E vs real DB (`tests/api/stripe-webhook-integration.spec.ts`) — 6 ✓
Events signed with the real webhook secret (`generateTestHeaderString`), POSTed to the server; DB row checked via service role. Business row restored after.

| # | Test (normal + edge flow) | Event (signed) | DB before → after | Result |
|---|---|---|---|---|
| 1 | **payment activates** | checkout.session.completed (client_ref=bizA, cus, sub) | expired → **active** + cus/sub ids stored | ✓ |
| 2 | cancel revokes | customer.subscription.deleted (id=sub) | active → **canceled** | ✓ |
| 3 | failed renewal revokes | invoice.payment_failed (customer=cus) | active → **canceled** | ✓ |
| 4 | renewal recovery | invoice.paid (customer=cus) | canceled → **active** | ✓ |
| 5 | **forged signature** | deleted event signed w/ wrong secret | 400, DB **unchanged** (still active) | ✓ |
| 6 | unmatched business | checkout w/ unknown client_reference_id | 200, our biz **untouched** | ✓ |

## 5. API — enforcement vs real generate APIs (`tests/api/billing-enforcement.spec.ts`) — 5 ✓
Seed billing state via service role, call real endpoints as authed user A. Gate runs before AI (no quota). Row restored after.

| # | Test | Seeded state | Endpoint | Expected | Result |
|---|---|---|---|---|---|
| 1 | expired blocks generate | trialing, end=−1d | POST /api/generate | 402 `SUBSCRIPTION_REQUIRED` | ✓ |
| 2 | expired blocks cleanup | trialing, end=−1d | POST /api/preprocess-image | 402 `SUBSCRIPTION_REQUIRED` | ✓ |
| 3 | canceled blocks | canceled | POST /api/generate | 402 `SUBSCRIPTION_REQUIRED` | ✓ |
| 4 | active passes gate | active | POST /api/generate | not `SUBSCRIPTION_REQUIRED` | ✓ |
| 5 | future trial passes | trialing, end=+7d | POST /api/generate | not `SUBSCRIPTION_REQUIRED` | ✓ |

---

## Coverage summary

**Normal user flow** — new trial → generate during trial (#5.5) → trial expires & blocks (#5.1–2) → pay (#4.1 activates) → renew (#4.4) → all green.

**Edge cases** — exact trial boundary, null/malformed dates, unknown/defensive status, fail-closed on missing data, forged signatures, unmatched business, missing client_reference_id, DB errors, idempotent redelivery, expanded vs string Stripe ids, non-subscription checkout.

**Security** — signature verification enforced (forged → 400, DB untouched); business writes are service-role only; access fails closed.
