// Anonymous Street View proxy for the public /try page. Shares the
// vb_try_maps_count soft cap with the autocomplete route so a single visitor
// can't burn the Maps quota by spamming address pickers.

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  StreetViewError,
  computeBearing,
  fetchPanoramaMetadata,
  fetchStreetViewCandidates,
  geocodeAddress,
} from "@/lib/street-view";

export const runtime = "nodejs";
export const maxDuration = 30;

const MIN_LEN = 5;
const MAX_LEN = 250;
const MAPS_COOKIE = "vb_try_maps_count";
const MAPS_CAP = 50;
const COST_PER_LOOKUP = 4; // geocode + metadata + 3 image fetches ≈ 5 calls

export async function POST(req: Request) {
  const cookieStore = await cookies();
  const current = Math.max(0, parseInt(cookieStore.get(MAPS_COOKIE)?.value ?? "0", 10) || 0);
  if (current >= MAPS_CAP) {
    return NextResponse.json(
      { error: "limit_reached", reason: "maps" },
      { status: 429 },
    );
  }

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

    const setCookie = `${MAPS_COOKIE}=${current + COST_PER_LOOKUP}; Max-Age=86400; Path=/; SameSite=Lax`;

    return NextResponse.json(
      {
        formattedAddress: geo.formattedAddress,
        candidates,
        attribution: "Imagery © Google",
      },
      { headers: { "Set-Cookie": setCookie } },
    );
  } catch (err) {
    if (err instanceof StreetViewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Address lookup failed" }, { status: 500 });
  }
}
