import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = !!(
    process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL
  );

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();

  if (!bizUser && !isAdmin) {
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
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
    return NextResponse.json(
      { error: "Invalid placeId" },
      { status: 400 },
    );
  }
  if (address.length > MAX_LEN) {
    return NextResponse.json(
      { error: `Address must be under ${MAX_LEN} characters` },
      { status: 400 },
    );
  }

  try {
    const geo = await geocodeAddress(
      placeId ? { placeId } : { address },
    );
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
