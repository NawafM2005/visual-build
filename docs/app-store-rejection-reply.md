# App Store Connect — reply to 5.1.1(i) / 5.1.2(i) rejection

Submission ID rejected: `26c57665-c759-493a-a5e2-5bd8c884bbd2`
Review date: May 19, 2026 · Review device: iPad Air 11-inch (M3)
Rejected build: 1.0 (2)
Resubmission build: **1.0 (3)**

---

## Before you submit build 1.0(3)

1. App Store Connect → My Apps → VisualBuild → **App Privacy** → set
   **Privacy Policy URL** = `https://www.visualbuild.ca/privacy` (the
   live URL — the previous `visualbuild.app/privacy` was a placeholder
   from earlier docs). Verify the page returns 200 in a browser.
2. App Store Connect → **App Information** → **Privacy Policy** field —
   same URL.
3. Bump build version (`mobile/app.json` → `expo.ios.buildNumber`) to
   `"3"` if not already.
4. Run `eas build --platform ios --profile production` from `mobile/`.
5. After the build finishes, `eas submit --platform ios --latest` and
   wait for the App Store Connect "delivered" email.
6. Add the new build to the rejected version (App Store Connect → App
   Store → 1.0 Prepare for Submission → Build section, pick build 3) and
   tap **Submit for Review**.
7. Paste the reply below into the resolution thread on the original
   rejection.

---

## Paste this in the resolution thread

> Hi Review Team,
>
> Thanks for the feedback. We've addressed both 5.1.1(i) and 5.1.2(i)
> in build 1.0(3):
>
> 1. **In-app consent before sending any data.** Before the first AI
>    generation, the app shows a modal that explains in plain language
>    what data is sent (the uploaded house photo, the chosen
>    material/category or custom prompt text, and an optional reference
>    image), names the recipient (**Google Gemini**, operated by Google
>    LLC), and links to our full privacy policy. The user must tap
>    "I understand — continue" to proceed; tapping Cancel sends nothing.
>    Consent is recorded locally and re-prompted if our disclosure ever
>    materially changes.
> 2. **Persistent disclosure.** A caption directly under the Generate
>    button reads "Sends your photo to Google Gemini. Learn more →" on
>    every generation, opening the privacy policy in an in-app browser.
> 3. **In-app privacy access.** A "Privacy policy" link is now present
>    in the profile menu (signed-in), and on the homepage, the
>    free-trial screen, and the sign-in screen — all reachable without
>    an account.
> 4. **Privacy policy update.** Our policy at
>    https://www.visualbuild.ca/privacy now leads section 5 with:
>    "VisualBuild uses Google Gemini, operated by Google LLC, as a
>    third-party AI service to generate your before/after images." It
>    enumerates exactly what is sent (uploaded house photo, optional
>    reference image, text prompt), states that no name, email,
>    location, or account identifier is included, and confirms the data
>    is not used to train any third-party AI model beyond fulfilling
>    the single request. The Privacy Policy URL configured in App
>    Store Connect has been updated to match this URL.
>
> Reproduction tips for re-review:
>
> - **Free-trial flow (no sign-in required)** — Open the app → tap "Try
>   it free" → pick a photo → tap Generate. The consent modal appears
>   the first time and names Google Gemini. Cancel sends nothing; tap
>   the "Read our full privacy policy" link to view the policy in-app.
> - **Authed flow** — Sign in → upload a photo → pick a material → tap
>   Generate. Same modal on first run; persistent caption beneath the
>   Generate button every time.
> - **Privacy access without an account** — Privacy policy link is on
>   the launch screen footer, on the free-trial screen footer, and on
>   the sign-in screen.
>
> Happy to walk through any of this if anything still looks off. Thanks!

---

## What we did, by file (for our own record)

**Web**
- `web/src/app/(marketing)/privacy/page.tsx` — lead sentence of §5 now
  says "VisualBuild uses Google Gemini, operated by Google LLC, as a
  third-party AI service…". Effective date bumped to May 19, 2026.

**Mobile (new files)**
- `mobile/components/AIConsentModal.tsx` — first-run consent modal
- `mobile/lib/aiConsent.ts` — AsyncStorage helper, versioned key
  `vb_ai_consent_v1`
- `mobile/components/PrivacyFooterLink.tsx` — shared link helper
  (`PrivacyFooterLink`, `GenerateCaption`, `openPrivacy`, `PRIVACY_URL`)

**Mobile (modified)**
- `mobile/app/(app)/dashboard.tsx` — consent gate before generation +
  persistent caption under Generate
- `mobile/app/try.tsx` — same consent gate + caption + footer link
- `mobile/app/index.tsx` — footer link
- `mobile/app/(auth)/login.tsx` — footer link
- `mobile/components/ProfileMenu.tsx` — "Privacy policy" row
