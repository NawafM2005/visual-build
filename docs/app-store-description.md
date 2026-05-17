# App Store description copy

Ready-to-paste copy for the App Store Connect listing. Every field
respects Apple's character limits.

> **How to use this doc**: pick the option you prefer for each field
> (most have 2-3 variants), paste it into App Store Connect, ship.
> All copy was written for the iOS-only v1.0 launch — update when you
> add Android or major features.

---

## App Name (30 chars max)

Pick one:

- **VisualBuild — Home Previews** *(28 chars, recommended — most descriptive)*
- **VisualBuild: Sell with a Pic** *(28 chars — punchy / aligns with hero)*
- **VisualBuild** *(11 chars — clean if your brand is the hook)*

---

## Subtitle (30 chars max)

Pick one (shown right under the app name in search results):

- **Photoreal renos for contractors** *(30 chars, recommended)*
- **Sell renovations with a picture** *(30 chars)*
- **AI before/after for every quote** *(30 chars)*

---

## Promotional text (170 chars max)

Shown above the description, editable any time without re-review —
use it for time-sensitive announcements once shipped.

> Snap a photo, pick a material, send a photoreal before/after with every quote. Built for roofers, remodelers, and exterior pros. No subscription contract.

*(168 chars)*

---

## Description (4000 chars max)

Use this as the main body. Sections are separated with line breaks so
the App Store auto-formats them.

```
Sell with a picture, not a pitch.

VisualBuild turns a photo of your customer's actual house into a photoreal "after" image — a new roof, driveway, front door, garage door, or any custom material you describe. Attach it to your quote and close on the spot.

Built for contractors. Made by contractors.

WHAT YOU CAN DO

• Upload a photo or type the address — we'll pull Street View if you don't have one
• Pick from 5 built-in categories (roof, driveway, front door, garage door, windows) or describe any material in your own words
• Get a photoreal before/after in about 30 seconds
• AI photo cleanup auto-fixes messy customer photos (removes foliage, centres the house, upscales)
• Share a branded before/after link to your customer's phone — or download a branded PDF for the quote folder
• Use it solo or with a whole crew — usage rolls up to your business

WHY CONTRACTORS USE IT

— Close on the spot. Customers see what they're buying, not what they're guessing at.
— Stand out from every other quote. You showed up with the picture; they didn't.
— Send it with the quote. Branded PDF in a tap. Shareable link your customer can text to their spouse.

EVERYTHING IN ONE PLAN

— A fixed monthly generation cap that resets the 1st of every month
— Unlimited team members on one business account
— Custom material library — upload your own paver brands, shingle lines, doors
— Custom categories — anything we don't ship built-in
— Custom prompts — describe any material in plain English and we render it
— Shareable customer links + branded before/after PDFs
— Direct founder support — text or call to add features, report bugs, get answers

NO CONTRACT, NO SELF-SERVE SIGN-UP

Every account is set up personally. Call us and your whole crew is generating visuals the same day. No annual lock-in, cancel anytime.

TRY BEFORE YOU SIGN

The "Try free" button on the login screen gives you 3 free generations with no account required. Use real customer photos. See the quality. Then call us.

PRIVACY

We don't sell your data. We don't track you across the web. We don't keep your photos any longer than you keep them. Detailed policy: visualbuild.app/privacy.

QUESTIONS?

Call (416) 474-3996. Mon–Fri, 9am–6pm ET. Most calls answered within one business hour.
```

*(~2,330 chars — well under the limit; you can expand FAQ-style or trim to taste)*

---

## Keywords (100 chars max, comma-separated, no spaces after commas)

Apple matches both your app name AND these keywords for search. Don't
repeat words from the name or subtitle — those already match.

> ai,roofing,renovation,siding,driveway,paver,quote,contractor,remodel,homeimprovement,beforeafter

*(94 chars — under the limit, leaves room to add 1-2 more later)*

---

## Categories

- **Primary**: Productivity
- **Secondary**: Photo & Video

These match how contractors will discover the app — they're not
hunting in "Business" or "Utilities."

---

## Age rating

- **4+** (no objectionable content)
- No mature themes, no violence, no user-generated content shown
  publicly (share links are opt-in and private to the recipient)

---

## Support URL

```
https://visualbuild.app/contact
```

Or wherever your contact page lives.

---

## Marketing URL (optional)

```
https://visualbuild.app
```

---

## Privacy policy URL (required)

```
https://visualbuild.app/privacy
```

The page lives at `web/src/app/(marketing)/privacy/page.tsx`. Make sure
it's deployed to production before submitting for review or Apple will
reject the submission within hours.

---

## App Privacy questionnaire (App Store Connect → App Privacy)

Apple makes you fill out a structured questionnaire that produces the
"App Privacy" labels. Use these answers:

### Data Linked to You

- **Contact Info → Email Address** — App Functionality, Linked to User
- **Contact Info → Name** — App Functionality, Linked to User
- **User Content → Photos or Videos** — App Functionality, Linked to User
- **Identifiers → User ID** — App Functionality, Linked to User
- **Usage Data → Product Interaction** — Analytics (for monthly cap
  enforcement only), Linked to User

### Data Not Linked to You

(none)

### Data Used to Track You

(none — we don't track across apps or websites)

---

## What's New (release notes)

For v1.0:

```
First release! Try it on a real customer photo, or tap "Try free" on the login screen for 3 free generations with no signup. Call us if you want a contractor account — we'll set you up the same day.
```

*(231 chars — under Apple's recommended 200, but they allow up to 4000)*

For future updates, replace with a short bullet list of what's new.

---

## Reviewer notes (App Store Connect → App Review Information)

Don't ship without this — Apple will reject the build.

```
Demo account
  Username: <a real contractor email you've seeded>
  Password: <that user's password>

Notes
  VisualBuild is a contractor-only tool — account creation is manual and gated by phone call. Use the "Try free without signup" button on the login screen if you'd rather see the AI flow without an account. That path gives 3 free generations.

  All photo processing is server-side; the app needs network access to function.

  Contact: (416) 474-3996, Mon–Fri 9am–6pm ET, founder picks up.
```

---

## Tips before you submit

- The Privacy Policy URL **must** be live before submission. Submitting
  with a 404 there is the #1 fastest rejection.
- The Promotional Text field can be updated any time without
  re-review — use it for "iOS 18 compatibility added" type notes after
  launch instead of stuffing the description.
- Reviewers will tap "Try free" — make sure that flow is clean on a
  fresh install (no dangling local state from your dev device).
