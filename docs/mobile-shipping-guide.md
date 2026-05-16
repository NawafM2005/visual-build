# Mobile shipping guide

Step-by-step for taking the Expo app from "works in Expo Go on my phone"
to "live in the App Store + Google Play Store."

The code is done — what's below is the configuration, accounts, and
artwork that have to come from outside the repo.

---

## 0. Pre-flight checklist

- [ ] Apply pending Supabase migrations (`supabase/migrations/*.sql`) via
      the Supabase dashboard SQL editor. The custom-category hide toggle
      depends on `20260516000001_custom_category_is_hidden.sql`.
- [ ] Web app is deployed and reachable on a stable HTTPS domain (see
      [`web-deploy-guide.md`](./web-deploy-guide.md)).
- [ ] Privacy policy hosted at `/privacy` on the web app (required by both
      stores; see §7).
- [ ] Apple Developer Program ($99/yr) + Google Play Console ($25 one-time)
      accounts active.
- [ ] You can install Expo Go on a real iPhone + Android device and the
      current development app loads.

---

## 1. Replace placeholder artwork

`mobile/assets/images/` currently has the default Expo template artwork.
Swap in the VisualBuild branding before submitting:

| File | Size | Notes |
|---|---|---|
| `icon.png` | 1024×1024 PNG | iOS app icon. No transparency, no rounded corners (the OS rounds them). |
| `splash-icon.png` | square (e.g. 512×512) | Centred logo on splash screen, sized down to 200pt wide. Transparent background. |
| `android-icon-foreground.png` | 1024×1024 | Foreground layer of the adaptive icon. Safe zone in the inner 660×660. |
| `android-icon-background.png` | 1024×1024 | Background layer. Solid `#5558FF` works. |
| `android-icon-monochrome.png` | 1024×1024 | Monochrome version for themed icons (Android 13+). |
| `favicon.png` | 48×48 PNG | Web preview favicon. |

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

## 3. Google Play Console

1. Play Console → All apps → **Create app**.
2. Package name: `com.visualbuild.app`.
3. Default language, app name, free/paid (Free), declarations.
4. **Service account** for `eas submit`:
   - Console → Setup → API access → Create new service account in the
     linked Google Cloud project.
   - Grant the service account the **"Release manager"** role in Play
     Console (Users and permissions → Invite users → Add app → Release
     manager).
   - Download the JSON key, save as `mobile/play-store-service-account.json`.
   - The path is already in the root `.gitignore` so it won't be committed.
5. Fill in the dashboard:
   - **Data safety** form (declare: photos uploaded, used for App
     Functionality; account data, used for auth).
   - **Content rating** questionnaire.
   - **Privacy policy URL** → `https://your-domain.com/privacy`.

---

## 4. EAS setup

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

## 5. First production build

```sh
cd mobile
eas build --platform all --profile production
```

EAS provisions iOS signing certs (choose **"let EAS manage credentials"**
on first run) and generates an Android keystore. Build takes 15–30 min in
EAS's cloud; you get a `.ipa` and `.aab` to download.

Verify locally if you want, or jump straight to step 6.

---

## 6. Internal testing first (recommended)

Don't go straight to production. Catch device-specific bugs in TestFlight
+ Play Internal Testing:

```sh
eas submit --platform ios --latest --track testflight
eas submit --platform android --latest --track internal
```

Invite yourself + a few contractors. iTunes Connect → TestFlight →
Internal Testing. Play Console → Testing → Internal testing.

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

## 7. Privacy policy

Both stores require a published privacy policy URL. Minimum coverage:

- **What we collect**: email + name (contractor account creation),
  uploaded photos, generated images, share links.
- **What we don't**: location (camera EXIF stripped), background tracking,
  ad networks.
- **Third parties**: Supabase (storage + auth), Google AI / Gemini (image
  generation), Google Maps (address lookup + Street View).
- **Retention**: kept until the user / business deletes them.
- **Contact**: your contact email + phone (`shared/config/contact.ts`).

Add the page at `web/src/app/(marketing)/privacy/page.tsx` and link to
`https://your-domain.com/privacy` from both store listings + the in-app
sign-in screen if you want.

---

## 8. App Store production submission

When internal testing looks good:

```sh
eas submit --platform ios --latest --track production
eas submit --platform android --latest --track production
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

### Common rejection reasons + fixes (Apple)

- **No demo creds** → see above.
- **Photo permission not justified** → the `photosPermission` /
  `cameraPermission` strings in `app.json` are already plain-English;
  reviewers paste them in the rejection. They're fine.
- **AI/generated content not declared** → in App Privacy → Data Used to
  Track + Data Linked to User, mark "User Photos" as collected, used for
  "App Functionality."
- **Privacy policy URL missing** → see §7.

### Play Store common reasons

- Data safety form mismatches what the app does — declare photo uploads
  + account info.
- Foreground service / background permission added without need — we
  don't request either.

---

## 9. Required store assets

You'll be asked to upload these in the dashboards (not in `mobile/`).

| Asset | iOS | Android |
|---|---|---|
| App icon | from build | from build |
| Screenshots (6.7", 6.5", 5.5" iPhone; 7", 10" tablet for Android) | 3-5 | 2-8 |
| App preview video | optional | optional |
| Promotional graphic | n/a | 1024×500 PNG/JPG |
| Short description | 30 chars | 80 chars |
| Full description | 4000 chars | 4000 chars |
| Keywords / category | "Productivity" + "Photo & Video" | "Productivity" |

Generate screenshots from a real device (or [`fastlane snapshot`] if
fancier). Best ones: empty dashboard → photo picked → generation result
→ projects sheet → /categories with custom items.

---

## 10. Iterating after launch

For JS-only changes (UI, new screens, prompt tweaks), ship over-the-air —
no store re-review:

```sh
eas update --branch production
```

For native changes (new Expo modules, permissions, bundle id, version
bumps), build + submit again:

```sh
# Bump mobile/app.json `version` (user-facing semver).
eas build --platform all --profile production
eas submit --platform ios --latest --track production
eas submit --platform android --latest --track production
```

EAS auto-increments the iOS build number and Android versionCode
(`appVersionSource: "remote"` in `eas.json`).

---

## Files of interest

| File | Controls |
|---|---|
| `mobile/app.json` | App identity, icons, permissions, plugins |
| `mobile/eas.json` | Build profiles + submit config |
| `mobile/.env.example` | Required env vars (copy to `.env.local` for dev) |
| `mobile/assets/images/` | App icons + splash artwork |
| `mobile/play-store-service-account.json` | (gitignored) Play submit creds |

## Things only you can do

- [ ] Pay for Apple Developer Program ($99/yr)
- [ ] Pay for Google Play Console ($25 one-time)
- [ ] Design + export the 6 icon/splash assets in §1
- [ ] Write the privacy policy in §7 and host at `/privacy`
- [ ] Take store screenshots (5-8 images, real device)
- [ ] Write store descriptions (short + full, both stores)
- [ ] Provide demo contractor credentials in App Review Information
- [ ] Run `eas init`, `eas build`, `eas submit` once the above is ready
