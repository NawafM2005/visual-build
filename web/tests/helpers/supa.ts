// Supabase clients for tests.
// - createAuthedClient(): user-context client signed in via email/password. Uses
//   anon key; respects RLS. Returned with a `fetch` helper that adds the JWT
//   to any /api/* call so API tests don't have to plumb cookies.
// - createAdminClient(): service-role client. Bypasses RLS. Use only in tests
//   that need to seed/cleanup or test cross-tenant access from server side.

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { E2E, requireEnv } from "./env";

export type AuthedClient = {
  supabase: SupabaseClient;
  accessToken: string;
  refreshToken: string;
  userId: string;
  fetch: (path: string, init?: RequestInit) => Promise<Response>;
};

// Per-email cache so we don't trip Supabase's sign-in rate limit re-authing
// for every single test. JWT lifetime is ~1h by default which is far longer
// than a full Vitest run.
const authCache = new Map<string, AuthedClient>();

export async function createAuthedClient(
  user: { email: string; password: string },
): Promise<AuthedClient> {
  const cached = authCache.get(user.email);
  if (cached) return cached;

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anon = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const supabase = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: user.password,
  });
  if (error || !data.session)
    throw new Error(`Sign-in failed for ${user.email}: ${error?.message}`);

  const accessToken = data.session.access_token;
  const refreshToken = data.session.refresh_token;
  const userId = data.user!.id;

  // We hit /api/* with the JWT as a cookie (next-supabase reads cookies).
  const cookieHeader = buildSupabaseCookies(accessToken, refreshToken, url);
  const baseUrl = E2E.baseUrl;

  const fetchHelper = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers ?? {});
    headers.set("cookie", cookieHeader);
    if (!headers.has("content-type") && init.body && typeof init.body === "string") {
      headers.set("content-type", "application/json");
    }
    return fetch(`${baseUrl}${path}`, { ...init, headers });
  };

  const client: AuthedClient = { supabase, accessToken, refreshToken, userId, fetch: fetchHelper };
  authCache.set(user.email, client);
  return client;
}

export function createAdminClient(): SupabaseClient {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Build the cookie pair Next/Supabase expects. `@supabase/ssr` stores the
// session as `base64-<base64(json)>` under `sb-<projectRef>-auth-token`. For
// large payloads it chunks into `.0`, `.1`, …; our test session is small enough
// to fit in one cookie.
function buildSupabaseCookies(
  accessToken: string,
  refreshToken: string,
  supabaseUrl: string,
): string {
  const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
  const cookieName = `sb-${projectRef}-auth-token`;

  // Decode the JWT payload (server reads `user.id` etc. from it).
  const jwtBody = decodeJwtPayload(accessToken);

  const session = {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: jwtBody?.exp ?? Math.floor(Date.now() / 1000) + 3600,
    user: jwtBody ?? null,
  };
  const json = JSON.stringify(session);
  const b64 = Buffer.from(json, "utf8").toString("base64");
  return `${cookieName}=base64-${encodeURIComponent(b64)}`;
}

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1] + "===".slice((parts[1].length + 3) % 4);
    const json = Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}
