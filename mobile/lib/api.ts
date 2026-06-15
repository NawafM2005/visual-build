import { supabase } from "./supabase";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL;
if (!API_BASE) {
  throw new Error("EXPO_PUBLIC_API_BASE_URL missing from mobile/.env.local");
}

export type ApiError = { error: string; status: number; code?: string };

// Returns the current access token, forcing a refresh if there isn't one. On a
// cold start the session is restored from AsyncStorage asynchronously; if a
// request fires before that settles, getSession() can come back empty. Rather
// than send an unauthenticated request, refresh once to materialize a token.
async function getAccessToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) return session.access_token;
  }
  const {
    data: { session },
  } = await supabase.auth.refreshSession();
  return session?.access_token ?? null;
}

// Authed fetch wrapper.
// - Pulls the access token from the current Supabase session and sends it as
//   `Authorization: Bearer <jwt>` (web/src/lib/supabase/server.ts honors this).
//   Refreshes and retries once on 401/403 so a not-yet-restored session on cold
//   start doesn't strand the request unauthenticated.
// - Throws an ApiError on non-2xx so callers can `try/catch`.
// - Caller passes the expected response type as the generic.
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;

  async function send(token: string | null): Promise<Response> {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { ...init, headers });
  }

  let token = await getAccessToken();
  let res = await send(token);

  // A 401/403 here usually means the token was missing/expired/stale (common on
  // the first request after a cold start). Refresh once and retry before giving
  // up, so the app self-heals instead of stranding the user on an error screen.
  if (res.status === 401 || res.status === 403) {
    const refreshed = await getAccessToken(true);
    if (refreshed) {
      token = refreshed;
      res = await send(token);
    }
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let code: string | undefined;
    try {
      const body = (await res.json()) as { error?: string; code?: string };
      if (typeof body?.error === "string") message = body.error;
      if (typeof body?.code === "string") code = body.code;
    } catch {
      // body wasn't JSON; keep the default HTTP-status message
    }
    // Breadcrumb for EAS device logs / `expo start` console — surfaces what
    // failed and whether we even had a token (the cold-start failure mode).
    console.error(
      `[apiFetch] ${init.method ?? "GET"} ${path} -> ${res.status}` +
        ` (token: ${token ? "present" : "missing"}) ${message}`,
    );
    const err: ApiError = { error: message, status: res.status, code };
    throw err;
  }

  // Handle empty bodies (204 No Content from DELETE routes, or text returns).
  if (res.status === 204) return null as T;
  const text = await res.text();
  if (!text) return null as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Endpoint returned text/HTML; pass it through as a string.
    return text as unknown as T;
  }
}
