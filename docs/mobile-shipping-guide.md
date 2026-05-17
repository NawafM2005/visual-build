# Mobile shipping guide (iOS / App Store)

Step-by-step for taking the Expo app from "works in Expo Go on my phone"
to "live in the Apple App Store."

> Scope: **iOS only**. Android / Google Play Store is deferred. The
> Android build profile is still in `mobile/eas.json` so you can flip it
> on later — just skip every Android section here for now.

The code is done — what's below is the configuration, accounts, and
artwork that have to come from outside the repo.

---

## 0. Pre-flight checklist

- [X] Apply pending Supabase migrations (`supabase/migrations/*.sql`) via
  the Supabase dashboard SQL editor. The custom-category hide toggle
  depends on `20260516000001_custom_category_is_hidden.sql`.
- [X] Web app is deployed and reachable on a stable HTTPS domain (see
  [`web-deploy-guide.md`](./web-deploy-guide.md)).
- [X] Privacy policy hosted at `/privacy` on the web app (Apple requires
  a published URL; see §6).
- [X] **Apple Developer Program** membership active ($99/yr).
- [X] You can install Expo Go on a real iPhone and the current dev app
  loads.

---

## 1. Replace placeholder artwork

`mobile/assets/images/` currently has the default Expo template artwork.
Swap in the VisualBuild branding before submitting:

| File                | Size                   | Notes                                                                            |
| ------------------- | ---------------------- | -------------------------------------------------------------------------------- |
| `icon.png`        | 1024×1024 PNG         | iOS app icon. No transparency, no rounded corners (the OS rounds them).          |
| `splash-icon.png` | square (e.g. 512×512) | Centred logo on splash screen, sized down to 200pt wide. Transparent background. |
| `favicon.png`     | 48×48 PNG             | Web preview favicon.                                                             |

The Android adaptive-icon files (`android-icon-foreground/background/monochrome.png`)
are referenced in `mobile/app.json` but unused while we're iOS-only —
leave the template ones in place or delete the Android block from `app.json`.

Budget half a day in Figma; use the existing `logo.png` as the source.

---

## 2. Apple Developer + App Store Connect

1. **App Store Connect** → My Apps → **+** → New App.
2. Bundle ID: `com.visualbuild.app` (must match `mobile/app.json`).
3. SKU: any unique string, e.g. `visualbuild-ios-001`.
4. Once created, copy:
   - The numeric **App ID** (from the URL bar after creating).
   - Your **Apple Team ID** (Membership → Team ID).
   - The Apple ID email you use for App Store Connect.
5. Open `mobile/eas.json` and replace the three placeholders under
   `submit.production.ios`:
   ```json
   "appleId": "you@example.com",
   "ascAppId": "1234567890",
   "appleTeamId": "ABCDE12345"
   ```

---

## 3. EAS setup

```sh
npm install -g eas-cli
cd mobile
eas login
eas init           # links to your Expo account, fills extra.eas.projectId
```

Set production env vars on EAS (these get baked into builds — the local
`.env.local` only affects `expo start`):

```sh
eas env:create production EXPO_PUBLIC_API_BASE_URL=https://your-vercel-domain.com
eas env:create production EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
eas env:create production EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

(The Supabase URL/key are the same values you set on Vercel — the mobile
app authenticates against the same Supabase project as the web app.)

---

## 4. First production build (iOS)

```sh
cd mobile
eas build --platform ios --profile production
```

EAS provisions iOS signing certs on the first run — choose **"let EAS
manage credentials"**. Build takes 15–30 min in EAS's cloud; you get a
downloadable `.ipa`.

---

## 5. TestFlight first

Don't go straight to production. Catch device-specific bugs in TestFlight:

```sh
eas submit --platform ios --latest
```

Invite yourself + a few contractors via App Store Connect → TestFlight →
Internal Testing.

Test the whole flow on a fresh device:

- [ ] Open the app → marketing homepage loads.
- [ ] Tap **Try free** → /try → pick a photo OR enter address → generate.
- [ ] Tap **Sign in** → log in with a real contractor account → land on
  dashboard.
- [ ] Pick a photo → category → generate → see before/after.
- [ ] Open Projects → see the project you just made.
- [ ] Tap **Download** → save image + PDF.
- [ ] Tap **Share** → native share sheet → paste link in iMessage to
  yourself → opens in browser.
- [ ] /categories → toggle a built-in → reload → still toggled.
- [ ] Profile menu → Sign out → land on homepage.
- [ ] Force-quit + reopen while signed in → straight to dashboard (no
  homepage flash).

---

## 6. Privacy policy

Apple requires a published privacy policy URL. Minimum coverage:

- **What we collect**: email + name (contractor account creation),
  uploaded photos, generated images, share links.
- **What we don't**: location (camera EXIF stripped), background tracking,
  ad networks.
- **Third parties**: Supabase (storage + auth), Google AI / Gemini (image
  generation), Google Maps (address lookup + Street View).
- **Retention**: kept until the user / business deletes them.
- **Contact**: your contact email + phone (`shared/config/contact.ts`).

Add the page at `web/src/app/(marketing)/privacy/page.tsx` and link to
`https://your-domain.com/privacy` from the App Store listing.

---

## 7. App Store production submission

When TestFlight looks good:

```sh
eas submit --platform ios --latest
```

### App Store reviewer notes

Apple **will reject** if reviewers can't log in. In App Store Connect →
**App Review Information**:

```
Demo account
  Username: <a real contractor email you've seeded>
  Password: <that user's password>

Notes
  VisualBuild is a contractor-only tool — account creation is manual.
  Use the "Try free without signup" button on the login screen if you'd
  rather see the AI flow without an account.
```

### Common rejection reasons + fixes

- **No demo creds** → see above.
- **Photo permission not justified** → the `photosPermission` /
  `cameraPermission` strings in `app.json` are already plain-English;
  reviewers paste them in the rejection. They're fine.
- **AI/generated content not declared** → in App Privacy → Data Used to
  Track + Data Linked to User, mark "User Photos" as collected, used for
  "App Functionality."
- **Privacy policy URL missing** → see §6.

---

## 8. Required App Store assets

You'll be asked to upload these in App Store Connect (not in `mobile/`).

| Asset                                                                         | Required                                               |
| ----------------------------------------------------------------------------- | ------------------------------------------------------ |
| App icon                                                                      | from build                                             |
| Screenshots — 6.7" iPhone (e.g. iPhone 15 Pro Max), 6.5" iPhone, 5.5" iPhone | 3–5 per size                                          |
| App preview video                                                             | optional                                               |
| Short description                                                             | 30 chars                                               |
| Full description                                                              | 4000 chars                                             |
| Keywords                                                                      | comma-separated, 100 chars total                       |
| Category                                                                      | "Productivity" (primary) + "Photo & Video" (secondary) |

Generate screenshots from a real device (or [`fastlane snapshot`] if
fancier). Best ones: empty dashboard → photo picked → generation result
→ projects sheet → /categories with custom items.

---

## 9. Iterating after launch

For JS-only changes (UI, new screens, prompt tweaks), ship over-the-air —
no App Store re-review:

```sh
eas update --branch production
```

For native changes (new Expo modules, permissions, bundle id, version
bumps), build + submit again:

```sh
# Bump mobile/app.json `version` (user-facing semver).
eas build --platform ios --profile production
eas submit --platform ios --latest
```

EAS auto-increments the iOS build number (`appVersionSource: "remote"`
in `eas.json`).

---

## Files of interest

| File                      | Controls                                           |
| ------------------------- | -------------------------------------------------- |
| `mobile/app.json`       | App identity, icons, permissions, plugins          |
| `mobile/eas.json`       | Build profiles + submit config                     |
| `mobile/.env.example`   | Required env vars (copy to `.env.local` for dev) |
| `mobile/assets/images/` | App icons + splash artwork                         |

## Things only you can do

- [ ] Pay for Apple Developer Program ($99/yr)
- [ ] Design + export the icon + splash assets in §1
- [ ] Write the privacy policy in §6 and host at `/privacy`
- [ ] Take App Store screenshots (3–5 per device size, real device)
- [ ] Write App Store description + keywords
- [ ] Provide demo contractor credentials in App Review Information
- [ ] Run `eas init`, `eas build --platform ios`, `eas submit --platform ios` once the above is ready

---

## When you decide to add Android later

- Re-add a `## Google Play Console` setup section (account, service
  account JSON, data-safety form, content rating).
- `mobile/app.json` already has `android.package` set + adaptive-icon
  paths; design the three Android icon layers.
- `mobile/eas.json` already has the `submit.production.android` block
  with a `serviceAccountKeyPath` placeholder.
- Build with `eas build --platform android --profile production`,
  submit with `eas submit --platform android`.
