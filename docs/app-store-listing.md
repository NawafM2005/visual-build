# App Store Connect — Listing Copy & Metadata

Everything to paste into App Store Connect for the VisualBuild iOS app.
Field character limits are noted in `()`. Current build at time of writing:
**1.0.1 (5)**.

- **App:** VisualBuild
- **Bundle ID:** `com.visualbuild.app`
- **ASC App ID:** `6770316632`
- **Apple Team:** `XDTDFD7U4H` (Nawaf Mahmood — Individual)
- **Marketing site:** https://www.visualbuild.ca

> ⚠️ **App Review note:** account creation is **manual / invite-only** (no
> self-serve sign-up). App Review **cannot** create an account, so you MUST
> supply a working demo login in the *App Review Information* section or the
> build will be rejected. See [Demo account](#app-review-information) below.

---

## App Name (30)
```
VisualBuild
```

## Subtitle (30)
Pick one (all ≤30 chars):
```
Before/after reno visuals
```
Alternatives:
- `AI home-reno visuals in 30s` (27)
- `Show the after. Win the job.` (28)
- `Photoreal renovation previews` (30)

## Promotional Text (170)
*(Editable any time without a new build — use it for the current hook.)*
```
Now with 21 categories across exterior, outdoor AND interior — kitchens, floors, roofs, siding and more. Plus Enhance to sharpen soft photos before you generate.
```

## Keywords (100, comma-separated, no spaces after commas)
```
renovation,contractor,remodel,before after,home improvement,roofing,siding,kitchen,exterior,AI,quote,estimate
```

---

## Description (4000)

```
VisualBuild turns a customer's house photo into a photorealistic "after" image in about 30 seconds. Snap or upload a photo, pick the upgrade — a charcoal asphalt roof, brick-paver driveway, new kitchen cabinets, hardwood floors — and show your customer exactly what their home will look like before they sign. Closing a job is a lot easier when they can see it.

Built for renovation and remodeling contractors. Attach a real before/after to every quote instead of asking customers to imagine it.

WHAT YOU CAN DO

• 21 built-in categories across exterior, outdoor, and interior:
  Roof, Siding, Exterior Paint, Windows, Front Door, Garage Door, Shutters,
  Driveway, Walkway, Fence, Deck, Patio, Pergola, Pool, Landscaping,
  Flooring, Carpet, Interior Walls, Stairs, Kitchen Cabinets, and Kitchen Countertops.

• Custom Prompt — describe any material or finish in your own words
  ("matte black metal roof with slate-grey trim") and we render it.

• Find by Address — no photo? Type the address and we pull a Street View
  shot of the house and pick the best angle automatically.

• AI Photo Cleanup — automatically removes foliage, neighboring houses, and
  clutter and centers the subject before generating.

• Enhance — sharpens soft, low-resolution, or grainy photos so the final
  visual looks crisp.

• Your own material library — upload your proprietary shingle lines, paver
  brands, or door styles and reuse them across jobs.

• Custom categories — add anything we don't ship built-in; it shows up for
  your whole team.

• Share & ship — send a branded before/after link the customer opens on
  their phone, or hand over a branded before/after PDF with your quote.

BUILT FOR A TEAM

One business account, unlimited team members. Everyone logs in under the same
account and your monthly generations roll up together. Custom materials and
categories created by anyone on the team are available to everyone.

PRICING

One plan, one price: 150 generations per month shared across your whole crew.
The counter resets on the 1st of each month. Accounts are set up personally —
contact us to get started.

NOTE

VisualBuild is a tool for contractors with a VisualBuild business account.
Account creation is handled by our team (no self-serve sign-up). Visit
www.visualbuild.ca to get set up.
```

---

## What's New (release notes) (4000)

```
A big update — VisualBuild now covers the whole house, inside and out.

• Expanded to 21 categories. Added interiors — Flooring, Carpet, Interior
  Walls, Stairs, Kitchen Cabinets, and Kitchen Countertops — plus more
  exterior and outdoor options.

• New "Enhance" tool sharpens soft, low-res, or grainy photos before you
  generate, so the after-image looks crisp.

• The iPhone app is now at full feature parity with the web app — address
  lookup, AI cleanup, custom prompts, custom materials, share links, and
  branded PDF download all work on mobile.

• Performance and reliability improvements throughout.
```

---

## App Store Categories
- **Primary:** Business
- **Secondary:** Graphics & Design *(or Productivity)*

## URLs
- **Marketing URL:** https://www.visualbuild.ca
- **Support URL:** https://www.visualbuild.ca/contact
- **Privacy Policy URL:** https://www.visualbuild.ca/privacy  *(confirm this route exists)*

## Copyright
```
© 2026 Nawaf Mahmood
```

## Age Rating
- Expected **4+** (no objectionable content). Answer "None" to all content
  descriptors in the questionnaire.

## Pricing & Availability
- **Free** to download (access is gated behind a business account, billed
  outside the App Store). No in-app purchases.

---

## App Privacy (data collection)
The app authenticates against Supabase and uploads user-provided house photos
to our backend for AI processing. Declare in the App Privacy questionnaire:

| Data type | Collected | Linked to user | Used for tracking | Purpose |
|---|---|---|---|---|
| Email address | Yes | Yes | No | App functionality (auth) |
| Photos (user-uploaded house images) | Yes | Yes | No | App functionality (generate the after-image) |
| User content (generated images, project names) | Yes | Yes | No | App functionality |
| Usage data / diagnostics | If applicable | — | No | Analytics / app functionality |

No data is used for tracking across other apps. No third-party advertising.
*(Verify against the actual Supabase tables + any analytics SDK before
submitting.)*

---

## App Review Information

> **Critical:** supply a demo account — reviewers cannot self-register.

- **Sign-in required:** Yes
- **Demo account username:** `__________________`  *(fill in a real reviewer login)*
- **Demo account password:** `__________________`
- **Notes to reviewer:**
```
VisualBuild is a B2B tool for renovation contractors. Account creation is
manual (no public sign-up), so please use the demo credentials above.

To test the core flow:
1. Sign in with the demo account.
2. On the dashboard, upload a house photo (or use "Find by address" and type
   any street address to pull a Street View image).
3. Pick a category and material, then tap Generate to see the AI before/after.
4. Optionally tap Share to create a link, or Download for a branded PDF.

AI image generation runs on our server (Google Gemini). Uploaded photos are
processed to produce the requested "after" visual. A consent/disclosure screen
is shown before any AI processing.
```

- **Contact:** Nawaf Mahmood — nawaf.mahmood2005@gmail.com

---

## Pre-submit checklist
- [ ] Demo account filled in and verified working on build 1.0.1 (5)
- [ ] Privacy Policy URL resolves (`/privacy`)
- [ ] Support URL resolves (`/contact`)
- [ ] 6.7"/6.9" iPhone screenshots uploaded (see `docs/app-store-assets-output/`)
- [ ] 13" iPad screenshots uploaded (see `docs/app-store-assets-output/ipad/`)
- [ ] App Privacy answers match actual data collection
- [ ] Export compliance: `ITSAppUsesNonExemptEncryption` is already `false` in app.json — no extra step
```
