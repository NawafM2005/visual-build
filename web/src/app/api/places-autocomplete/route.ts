import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 10;

const MIN_LEN = 3;
const MAX_LEN = 250;
const MAX_SESSION_TOKEN_LEN = 100;

type GooglePrediction = {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

type GoogleResponse = {
  status: string;
  predictions?: GooglePrediction[];
};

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

  const rawInput =
    body && typeof body === "object" && "input" in body
      ? (body as { input: unknown }).input
      : null;
  const input = typeof rawInput === "string" ? rawInput.trim() : "";

  if (input.length < MIN_LEN) {
    return NextResponse.json(
      { error: `Input must be at least ${MIN_LEN} characters` },
      { status: 400 },
    );
  }
  if (input.length > MAX_LEN) {
    return NextResponse.json(
      { error: `Input must be under ${MAX_LEN} characters` },
      { status: 400 },
    );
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
    return NextResponse.json(
      { error: "Google Maps API not configured" },
      { status: 500 },
    );
  }

  const url = new URL(
    "https://maps.googleapis.com/maps/api/place/autocomplete/json",
  );
  url.searchParams.set("input", input);
  url.searchParams.set("types", "address");
  url.searchParams.set("key", key);
  if (sessionToken) {
    url.searchParams.set("sessiontoken", sessionToken);
  }

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    return NextResponse.json(
      { error: "Autocomplete service unreachable" },
      { status: 502 },
    );
  }
  if (!res.ok) {
    return NextResponse.json(
      { error: "Autocomplete service unavailable" },
      { status: 502 },
    );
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
    return NextResponse.json(
      { error: "Autocomplete failed" },
      { status: 502 },
    );
  }

  const predictions = json.predictions.map((p) => ({
    placeId: p.place_id,
    description: p.description,
    mainText: p.structured_formatting?.main_text ?? p.description,
    secondaryText: p.structured_formatting?.secondary_text ?? "",
  }));

  return NextResponse.json({ predictions });
}
