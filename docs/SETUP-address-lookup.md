# Setup: Address → Street View lookup

Steps to do **before testing** the new "Find by address" feature.

## 1. Get a Google Maps Platform API key

1. Go to <https://console.cloud.google.com/>.
2. Create a new project (or pick an existing one).
3. Open **APIs & Services → Library** and enable both of these on this project:
   - **Geocoding API**
   - **Street View Static API**
   (The Street View metadata endpoint is part of the Street View Static API — no separate enablement needed.)
4. Open **APIs & Services → Credentials → Create credentials → API key**.
5. Click the new key, then **Edit API key**:
   - Under **API restrictions**, select **Restrict key** and check only the two APIs above.
   - **Do NOT add an HTTP referrer restriction** — we call from the server, not the browser. (If you're running in production with a static outbound IP, you can add an IP allowlist for extra safety.)
6. Copy the key.

## 2. Add the key to your env

In `/home/user/visual-build/.env.local` (create if it doesn't exist), add:

```
GOOGLE_MAPS_API_KEY=paste-the-key-here
```

Important: **no** `NEXT_PUBLIC_` prefix. The key is server-only.

## 3. (Strongly recommended) Cap free-tier spend

Google gives every Maps account a **$200/month recurring credit**, which covers ~7,500 address lookups before charging anything. To make sure a bug or abuse can't burn through that:

1. In Google Cloud Console → **APIs & Services → Quotas**, set per-day request limits:
   - Geocoding API: e.g. `1000` requests/day.
   - Street View Static API: e.g. `3000` requests/day (we fetch 3 images per lookup).
2. In **Billing → Budgets & alerts**, create a budget for ~$5/month and check the email-alert boxes at 50%/90%/100%. You'll get an email long before you actually pay anything.

## 4. Supabase / SQL

No database migrations are needed for v1. Skip this section.

(If we add a `geocode_cache` table later to avoid re-paying for repeat addresses, the migration will be checked in under `supabase/migrations/`.)

## 5. Restart the dev server

```
npm run dev
```

The new env var is only picked up on restart.

## 6. Test it

1. Sign in and open `/dashboard`.
2. In the empty-state photo area on the left, switch the toggle to **Find by address**.
3. Type a real residential address (e.g. `1600 Pennsylvania Ave NW, Washington, DC`) and hit Enter.
4. You should see three thumbnails labeled "Left angle / Front / Right angle", the formatted address above them, and `Imagery © Google` below.
5. Click the **Front** thumbnail → the main viewer should fill with the Street View image, exactly as if you'd uploaded a file.
6. Pick a category + option → click **Generate** → confirm the generated output appears.

### Error cases to sanity-check

- Garbage address (`asdfqwer`) → "Address not found".
- Rural address with no Street View coverage → "No street-level imagery available for this address".
- Empty / 4-character address → "Address must be at least 5 characters".

### Verify the key isn't leaking

Open DevTools → Network. With the address tab open but before submitting, you should see **zero** requests to `maps.googleapis.com` from the browser. Only `/api/street-view` calls go out. The key stays on the server.

### Verify the monthly cap is untouched

Address lookups should **not** count toward your monthly generation cap. Look at `/usage` before and after a lookup — the count should be unchanged. It only goes up after a successful Generate.

## 7. About the Google watermark

Street View images have the Google logo burned into the bottom-left corner. That's required by Google's terms and must not be cropped. It will appear in every generated "after" image (Gemini will preserve or warp it) — this is acceptable for Street View-sourced photos. Contractors who care about clean output should upload their own photo instead.

## 8. About the cleanup pass (automatic)

When a user clicks a Street View thumbnail, the app sends the image to Gemini for an automatic cleanup before the main generation:
- **Trees, branches, leaves, and other foliage covering the house are removed**, and the hidden wall/roof/window surface behind them is reconstructed.
- **Everything else is preserved exactly**: cars, fences, mailboxes, hardscape, people, the sky, the Google watermark.
- Cleanup typically takes 15–25 seconds. A loader is shown during this time.
- If cleanup fails for any reason (Gemini error, timeout), a toast appears and the **original** Street View image is used as the fallback — generation still works.

**Cost note:** Each Street View pick now costs **one extra Gemini call** on top of the main generation. This is not counted against your `monthly_generation_cap` (the cap only ticks on the final generation). If you'd like to limit Gemini spend per Street View pick (e.g. a contractor clicking through multiple thumbnails before generating), see the plan file for the per-File caching idea (phase 2).

**Resolution note:** Street View images are now fetched at **1280×1280** (`size=640x640&scale=2`) instead of the prior 600×400. This is the maximum free-tier resolution and the floor required by the Gemini image-edit model. Cost per request is unchanged (Street View Static bills per request, not per pixel).
