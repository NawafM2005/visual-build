# Stripe Setup Guide — VisualBuild

Step-by-step setup for billing VisualBuild contractors: the **$99/month (+ tax)** plan and the
**14-day free trial**. Every field to fill in is listed below.

---

## How billing works in VisualBuild (read this first)

VisualBuild's billing is **Stripe Payment Link + webhook**. The split:

| Piece | Who handles it |
|---|---|
| **14-day free trial** | The **app**, automatically. New businesses start a 14-day trial on creation (`subscription_status = 'trialing'`, `trial_ends_at = now + 14 days`). No card required. |
| **Taking payment ($99/mo)** | **Stripe**, via a Payment Link you send the contractor. |
| **Turning access on after they pay** | **Automatic** — the webhook (`/api/stripe/webhook`) flips the business to **Active** when Stripe confirms the payment. Manual **Mark active** in `/admin` remains as a fallback. |
| **Revoking on cancel / failed renewal** | **Automatic** — the webhook sets the business to **Canceled** and access is blocked immediately. |

**Important consequence:** because the app already gives the 14-day trial, the Stripe Payment
Link must **NOT** have its own trial — otherwise the contractor gets 28 days free (14 in-app +
14 in Stripe). The default guide below creates a **plain monthly subscription, no Stripe trial**.

> The end-to-end operator flow is in [§9](#9-day-to-day-operator-flow). If you'd rather have
> Stripe run the trial instead of the app, see [§10 (alternative)](#10-alternative--let-stripe-run-the-trial).

---

## 0. Prerequisites

- A Stripe account (sign up at https://dashboard.stripe.com). Business details + a bank account
  for payouts can be completed during activation.
- **Do everything in TEST MODE first.** Toggle **Test mode** (top-right of the Stripe dashboard).
  Products/links created in test mode do **not** copy to live mode — you'll repeat the steps in
  live mode at the end ([§8](#8-go-live)).

---

## 1. Business / account settings

Dashboard → **Settings** (gear icon, top-right) → **Business**.

| Setting | Where | Value to enter |
|---|---|---|
| **Public business name** | Settings → Business → Public details | `VisualBuild` |
| **Support email** | Settings → Business → Public details | your support email (e.g. the one in `shared/config/contact.ts`) |
| **Support phone** | Settings → Business → Public details | `(416) 474-3996` |
| **Statement descriptor** | Settings → Business → Public details → *Statement descriptor* | `VISUALBUILD` (max 22 chars — this is what shows on the customer's card statement) |
| **Website** | Settings → Business → Public details | your production URL |

---

## 2. Branding (so checkout looks like VisualBuild)

Dashboard → **Settings → Branding**.

| Field | Value |
|---|---|
| **Brand / accent color** | `#5558FF` (VisualBuild brand blue) |
| **Logo** | upload `web/public/logo.png` |
| **Icon** | upload a square icon (your app icon) |
| **Background color** | `#FFFFFF` |

This styles the hosted Payment Link page and the customer portal.

---

## 3. Create the product

Dashboard → **Product catalog** → **+ Add product** (or **+ Create product**).

| Field | Value |
|---|---|
| **Name** | `VisualBuild — Business` |
| **Description** | `Unlimited AI before/after home transformations for contractors (fair use). Whole team, every category, custom prompts, address search, photo cleanup & enhance, share links + branded PDF.` |
| **Image** | (optional) upload your logo |
| **Tax code** *(only if you enable Stripe Tax in §7)* | search **"Software as a service (SaaS)"** → pick the business-use SaaS code |

Don't save yet — add the price in the same form (next step).

---

## 4. Add the price

In the same product form, under **Pricing**:

| Field | Value |
|---|---|
| **Pricing model** | **Standard pricing** (a flat amount — **not** tiered or usage-based) |
| **Price** | `99.00` |
| **Currency** | `USD` |
| **Billing period** | **Recurring → Monthly** |
| **Include tax in price** | leave off (handle tax separately if needed) |

Click **Add product** / **Save product**.

> **Billing Canadian contractors in CAD?** Open the product → **+ Add another price** → set
> `CAD` at your CAD amount, same Monthly period. One product can hold both currencies.

---

## 5. Create the Payment Link (NO trial)

This is the URL you'll send contractors and put in the app's env var.

Dashboard → **Payment Links** → **+ New** (or **Create payment link**).

1. **Type:** choose **Subscription** (recurring).
2. **Product:** select **VisualBuild — Business / $99.00 / month**.
3. **Free trial:** **OFF / none.** ⚠️ Leave this disabled — the app already gives the 14-day
   trial. (This is the most important setting on this page.)
4. **Options** (expand "More options"):
   | Setting | Value |
   |---|---|
   | **Collect customer's address** | optional (Billing address recommended for tax/receipts) |
   | **Allow promotion codes** | **On** (lets you offer founder discounts later) |
   | **Adjustable quantity** | **Off** (one subscription per business) |
   | **Save card / phone** | defaults are fine |
   | **After payment** | **Show confirmation page**, or redirect to a thank-you URL on your site |
5. Click **Create link** and **copy the URL** (looks like `https://buy.stripe.com/xxxxxxxx`).

> **`client_reference_id` is automatic — don't add it manually.** The app appends
> `?client_reference_id=<businessId>` to this URL when it renders the Subscribe button, so every
> payment is tagged with the business that paid. You just paste the bare `https://buy.stripe.com/…`
> link into the env var.

---

## 6. Wire the link into the app

Set the env var the Billing tab reads (`web/src/app/(app)/billing/page.tsx` → `STRIPE_PAYMENT_LINK`).

**Local (`web/.env.local`):**
```
STRIPE_PAYMENT_LINK=https://buy.stripe.com/your-test-link
```

**Production (Vercel):** Project → **Settings → Environment Variables** → add
`STRIPE_PAYMENT_LINK` = your **live** link (set this in §8), scope **Production** → redeploy.

> Until this is set, the Billing tab's button safely falls back to a "Call to set up billing"
> contact CTA — nothing breaks.

---

## 7. Tax (optional)

Dashboard → **Settings → Tax**. Enable **Stripe Tax** only if you want Stripe to calculate
US sales tax / Canadian GST-HST automatically. You'll need to register your tax registrations
(nexus). If you're handling tax manually for now, **skip this**.

---

## 8. Go live

1. Finish Stripe **account activation** (Settings → Activate account: business details, bank
   account for payouts, identity).
2. Switch the dashboard from **Test mode** to **Live mode** (top-right toggle).
3. **Repeat §1–§5 in live mode** (products and Payment Links don't carry over from test).
4. Copy the **live** Payment Link → update `STRIPE_PAYMENT_LINK` in **Vercel (Production)** →
   redeploy.
5. Do one real $99 test purchase (you can refund it from the dashboard) to confirm the flow.

---

## 9. Day-to-day operator flow

This is the whole loop once Stripe is set up:

1. **Create the business** in `/admin` (Business name, owner name, email, password).
   → App auto-starts a **14-day trial**. They can generate immediately.
2. Contractor uses it during the trial. In `/admin` the business shows a **Trialing** badge with
   the end date.
3. **When they agree to continue:** send them the Payment Link (or they tap **Subscribe** on the
   Billing tab). They pay $99/mo in Stripe.
4. **The webhook auto-activates them** — on `checkout.session.completed` the app flips the
   business to **Active** (no manual step needed) and records the Stripe customer/subscription IDs.
   The `client_reference_id` ties the payment to the right business.
5. **Manual fallback:** if the webhook ever misses (e.g. someone paid via a bare link with no
   `client_reference_id`), you can still click **Mark active** in `/admin`.
6. If a trial lapses before they pay, the app blocks generating (402 "free trial ended") and the
   Billing tab shows **Upgrade — $99/month + tax**. Use **Restart 14-day trial** in `/admin` if you
   want to extend them.

**Cancellations / failed renewals:** handled automatically — when Stripe reports the subscription
canceled, unpaid, or a renewal payment fails, the webhook sets the business to **Canceled** and
access is blocked immediately. (A self-serve customer portal for contractors to manage their own
card/cancel is still a future add — see §11.)

---

## 10. Alternative — let Stripe run the trial

Only if you'd rather Stripe own the trial instead of the app. **Trade-offs:** the contractor must
enter a **credit card up front** (so the "no credit card" wording on the pricing page/app would
need to change), and you should stop relying on the app's manual trial to avoid double-counting.

To do it: in **§5 step 3**, turn **Free trial → 14 days** on the Payment Link. Stripe then
charges automatically on day 15. You'd typically pair this with the webhook in §11 so the app
flips to Active on its own. Not recommended for the current build — the manual trial keeps the
"no card to start" promise.

---

## 11. Webhook — auto-activation (BUILT)

The app has a webhook at **`POST /api/stripe/webhook`** that:
- `checkout.session.completed` → business **Active** + stores `stripe_customer_id` / `stripe_subscription_id`
- `customer.subscription.updated` → **Active** (active/trialing) or **Canceled** (anything else)
- `customer.subscription.deleted` → **Canceled**
- `invoice.payment_failed` → **Canceled** (access blocked immediately)
- `invoice.paid` → **Active** (renewal / recovery)

It needs **`STRIPE_SECRET_KEY`** and **`STRIPE_WEBHOOK_SECRET`** in env (see `.env.example`).

### 11a. Test it locally (Stripe CLI)
1. Install the Stripe CLI: `brew install stripe/stripe-cli/stripe` (macOS), then `stripe login`.
2. In `web/.env.local` set `STRIPE_SECRET_KEY=sk_test_…` (Dashboard → Developers → API keys).
3. Forward events to your dev server:
   ```
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   Copy the printed `whsec_…` into `web/.env.local` as `STRIPE_WEBHOOK_SECRET`, then restart `pnpm dev`.
4. Create a business in `/admin` (confirm **Trialing**). On the Billing tab as that owner, click
   **Subscribe** and pay with test card **`4242 4242 4242 4242`** (any future expiry, any CVC/ZIP).
5. Watch the `stripe listen` console: `checkout.session.completed` → 200. In `/admin` the business
   is now **Active** and generating works.
6. Cancel from the Stripe dashboard (or `stripe trigger customer.subscription.deleted`) → business
   flips to **Canceled**, generating blocked.

### 11b. Production webhook
Dashboard → **Developers → Webhooks → + Add endpoint**:
- **Endpoint URL:** `https://<your-domain>/api/stripe/webhook`
- **Events to send:** `checkout.session.completed`, `customer.subscription.updated`,
  `customer.subscription.deleted`, `invoice.payment_failed`, `invoice.paid`
- Copy the endpoint's **Signing secret** (`whsec_…`) → set `STRIPE_WEBHOOK_SECRET` in Vercel
  (Production), along with the live `STRIPE_SECRET_KEY`. Redeploy.

## 12. Future (not built)
- **Customer Portal:** Settings → Billing → Customer portal → enable **Cancel** + **Update
  payment method**, then link contractors to it for self-serve management.
- **Mobile Billing screen** (web is built first).

---

## Quick reference

| Item | Value |
|---|---|
| Plan name | VisualBuild — Business |
| Price | **$99.00 / month** (+ tax), recurring, Standard pricing |
| Currency | USD (optionally add CAD) |
| Stripe trial | **None** (app handles the 14-day trial) |
| Statement descriptor | `VISUALBUILD` |
| Brand color | `#5558FF` |
| Env var | `STRIPE_PAYMENT_LINK` = bare `https://buy.stripe.com/…` link |
| Activate a paid business | `/admin` → **Mark active** |
