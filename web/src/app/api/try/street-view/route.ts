// Anonymous Street View proxy for the public /try page.
// Address browsing doesn't count toward the visitor's 3-action budget
// (vb_try_count) — only Cleanup and Generate do — but it is capped per-IP to
// stop abusive loops against the paid Google APIs (see IP_LIMIT below).

import { NextResponse } from "next/server";
import {
  StreetViewError,
  computeBearing,
  fetchPanoramaMetadata,
  fetchStreetViewCandidates,
  geocodeAddress,
} from "@/lib/street-view";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const MIN_LEN = 5;
const MAX_LEN = 250;

// Address browsing is generous but not unbounded — each call hits paid Google
// Geocoding/Street View. Per-IP, per serverless instance. See lib/rate-limit.
const IP_LIMIT = 120;
const IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: Request) {
  const rl = rateLimit(`try-sv:${clientIp(req)}`, IP_LIMIT, IP_WINDOW_MS);
  if (!rl.ok) return tooManyRequests(rl.retryAfterSeconds);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawPlaceId =
    body && typeof body === "object" && "placeId" in body
      ? (body as { placeId: unknown }).placeId
      : null;
  const placeId = typeof rawPlaceId === "string" ? rawPlaceId.trim() : "";

  const rawAddress =
    body && typeof body === "object" && "address" in body
      ? (body as { address: unknown }).address
      : null;
  const address = typeof rawAddress === "string" ? rawAddress.trim() : "";

  if (!placeId && address.length < MIN_LEN) {
    return NextResponse.json(
      { error: `Address must be at least ${MIN_LEN} characters` },
      { status: 400 },
    );
  }
  if (placeId.length > 300) {
    return NextResponse.json({ error: "Invalid placeId" }, { status: 400 });
  }
  if (address.length > MAX_LEN) {
    return NextResponse.json(
      { error: `Address must be under ${MAX_LEN} characters` },
      { status: 400 },
    );
  }

  try {
    const geo = await geocodeAddress(placeId ? { placeId } : { address });
    const meta = await fetchPanoramaMetadata(geo.lat, geo.lng);
    const heading0 = computeBearing(meta.panoLat, meta.panoLng, geo.lat, geo.lng);
    const candidates = await fetchStreetViewCandidates(meta.panoId, heading0);

    return NextResponse.json({
      formattedAddress: geo.formattedAddress,
      candidates,
      attribution: "Imagery © Google",
    });
  } catch (err) {
    if (err instanceof StreetViewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Address lookup failed" }, { status: 500 });
  }
}
