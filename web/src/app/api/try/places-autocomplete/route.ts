// Anonymous Places autocomplete proxy for the public /try page.
// Address browsing doesn't count toward the visitor's 3-action budget
// (vb_try_count) — only Cleanup and Generate do — but it is capped per-IP to
// stop abusive loops against the paid Places API (see IP_LIMIT below).

import { NextResponse } from "next/server";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 10;

const MIN_LEN = 3;
const MAX_LEN = 250;
const MAX_SESSION_TOKEN_LEN = 100;

// Fires per keystroke (debounced) during address entry, so the ceiling is high
// — it's here to cap an abusive loop against the paid Places API, not honest
// typing. Per-IP, per serverless instance. See lib/rate-limit.
const IP_LIMIT = 300;
const IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

type GooglePrediction = {
  place_id: string;
  description: string;
  structured_formatting?: { main_text?: string; secondary_text?: string };
};
type GoogleResponse = { status: string; predictions?: GooglePrediction[] };

export async function POST(req: Request) {
  const rl = rateLimit(`try-ac:${clientIp(req)}`, IP_LIMIT, IP_WINDOW_MS);
  if (!rl.ok) return tooManyRequests(rl.retryAfterSeconds);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawInput =
    body && typeof body === "object" && "input" in body
      ? (body as { input: unknown }).input
      : null;
  const input = typeof rawInput === "string" ? rawInput.trim() : "";

  if (input.length < MIN_LEN) {
    return NextResponse.json({ error: `Input must be at least ${MIN_LEN} characters` }, { status: 400 });
  }
  if (input.length > MAX_LEN) {
    return NextResponse.json({ error: `Input must be under ${MAX_LEN} characters` }, { status: 400 });
  }

  const rawToken =
    body && typeof body === "object" && "sessionToken" in body
      ? (body as { sessionToken: unknown }).sessionToken
      : null;
  const sessionToken =
    typeof rawToken === "string" && rawToken.length > 0 && rawToken.length <= MAX_SESSION_TOKEN_LEN
      ? rawToken
      : null;

  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Google Maps API not configured" }, { status: 500 });
  }

  const url = new URL("https://maps.googleapis.com/maps/api/place/autocomplete/json");
  url.searchParams.set("input", input);
  url.searchParams.set("types", "address");
  url.searchParams.set("key", key);
  if (sessionToken) url.searchParams.set("sessiontoken", sessionToken);

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    return NextResponse.json({ error: "Autocomplete service unreachable" }, { status: 502 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: "Autocomplete service unavailable" }, { status: 502 });
  }

  const json = (await res.json()) as GoogleResponse;

  if (json.status === "ZERO_RESULTS") {
    return NextResponse.json({ predictions: [] });
  }
  if (json.status === "OVER_QUERY_LIMIT") {
    return NextResponse.json(
      { error: "Autocomplete is rate-limited. Try again shortly." },
      { status: 429 },
    );
  }
  if (json.status !== "OK" || !json.predictions) {
    return NextResponse.json({ error: "Autocomplete failed" }, { status: 502 });
  }

  const predictions = json.predictions.map((p) => ({
    placeId: p.place_id,
    description: p.description,
    mainText: p.structured_formatting?.main_text ?? p.description,
    secondaryText: p.structured_formatting?.secondary_text ?? "",
  }));

  return NextResponse.json({ predictions });
}
