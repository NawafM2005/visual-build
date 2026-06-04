// Server-only helpers for the address → Street View lookup feature.
// Never import from a client component — relies on GOOGLE_MAPS_API_KEY.

export const STREET_VIEW_IMAGE_SIZE = { width: 640, height: 640 } as const;

export type GeocodeResult = {
  lat: number;
  lng: number;
  formattedAddress: string;
};

export type StreetViewMetadata = {
  panoId: string;
  panoLat: number;
  panoLng: number;
};

export type CandidateId =
  | "far-left"
  | "left"
  | "near-left"
  | "front"
  | "near-right"
  | "right"
  | "far-right";

export type StreetViewCandidate = {
  id: CandidateId;
  heading: number;
  dataUrl: string;
};

export class StreetViewError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getKey(): string {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    throw new StreetViewError("Google Maps API not configured", 500);
  }
  return key;
}

export async function geocodeAddress(
  input: { address: string } | { placeId: string },
): Promise<GeocodeResult> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  if ("placeId" in input) {
    url.searchParams.set("place_id", input.placeId);
  } else {
    url.searchParams.set("address", input.address);
  }
  url.searchParams.set("key", getKey());

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new StreetViewError("Address lookup failed", 502);
  }
  if (!res.ok) {
    throw new StreetViewError("Address lookup failed", 502);
  }

  const json = (await res.json()) as {
    status: string;
    results?: Array<{
      formatted_address: string;
      geometry: { location: { lat: number; lng: number } };
    }>;
  };

  if (json.status === "OVER_QUERY_LIMIT") {
    throw new StreetViewError("Address lookups are rate-limited. Try again shortly.", 429);
  }
  if (json.status === "ZERO_RESULTS" || !json.results?.length) {
    throw new StreetViewError("Address not found", 404);
  }
  if (json.status !== "OK") {
    throw new StreetViewError("Address lookup failed", 502);
  }

  const top = json.results[0];
  return {
    lat: top.geometry.location.lat,
    lng: top.geometry.location.lng,
    formattedAddress: top.formatted_address,
  };
}

export async function fetchPanoramaMetadata(
  lat: number,
  lng: number,
): Promise<StreetViewMetadata> {
  const url = new URL("https://maps.googleapis.com/maps/api/streetview/metadata");
  url.searchParams.set("location", `${lat},${lng}`);
  url.searchParams.set("radius", "50");
  url.searchParams.set("source", "outdoor");
  url.searchParams.set("key", getKey());

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new StreetViewError("Address lookup failed", 502);
  }
  if (!res.ok) {
    throw new StreetViewError("Address lookup failed", 502);
  }

  const json = (await res.json()) as {
    status: string;
    pano_id?: string;
    location?: { lat: number; lng: number };
  };

  if (json.status === "OVER_QUERY_LIMIT") {
    throw new StreetViewError("Street View is rate-limited. Try again shortly.", 429);
  }
  if (
    json.status === "ZERO_RESULTS" ||
    json.status === "NOT_FOUND" ||
    !json.pano_id ||
    !json.location
  ) {
    throw new StreetViewError("No street-level imagery available for this address", 404);
  }
  if (json.status !== "OK") {
    throw new StreetViewError("Street View lookup failed", 502);
  }

  return {
    panoId: json.pano_id,
    panoLat: json.location.lat,
    panoLng: json.location.lng,
  };
}

// Initial bearing in degrees [0, 360) from point A to point B on the WGS-84 sphere.
export function computeBearing(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const φ1 = toRad(fromLat);
  const φ2 = toRad(toLat);
  const Δλ = toRad(toLng - fromLng);

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  return (toDeg(θ) + 360) % 360;
}

async function fetchStreetViewImage(
  panoId: string,
  heading: number,
): Promise<string> {
  const url = new URL("https://maps.googleapis.com/maps/api/streetview");
  url.searchParams.set(
    "size",
    `${STREET_VIEW_IMAGE_SIZE.width}x${STREET_VIEW_IMAGE_SIZE.height}`,
  );
  url.searchParams.set("pano", panoId);
  url.searchParams.set("heading", heading.toFixed(2));
  url.searchParams.set("pitch", "0");
  url.searchParams.set("fov", "55");
  url.searchParams.set("scale", "2");
  url.searchParams.set("key", getKey());

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new StreetViewError("Failed to load Street View image", 502);
  }
  if (!res.ok) {
    throw new StreetViewError("Failed to load Street View image", 502);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

export async function fetchStreetViewCandidates(
  panoId: string,
  centerHeading: number,
): Promise<StreetViewCandidate[]> {
  const norm = (h: number) => ((h % 360) + 360) % 360;
  const headings: Array<{ id: CandidateId; heading: number }> = [
    { id: "far-left", heading: norm(centerHeading - 45) },
    { id: "left", heading: norm(centerHeading - 25) },
    { id: "near-left", heading: norm(centerHeading - 10) },
    { id: "front", heading: norm(centerHeading) },
    { id: "near-right", heading: norm(centerHeading + 10) },
    { id: "right", heading: norm(centerHeading + 25) },
    { id: "far-right", heading: norm(centerHeading + 45) },
  ];

  const dataUrls = await Promise.all(
    headings.map((h) => fetchStreetViewImage(panoId, h.heading)),
  );

  return headings.map((h, i) => ({
    id: h.id,
    heading: h.heading,
    dataUrl: dataUrls[i],
  }));
}
