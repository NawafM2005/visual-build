import { supabase } from "./supabase";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL;
if (!API_BASE) {
  throw new Error("EXPO_PUBLIC_API_BASE_URL missing from mobile/.env.local");
}

export type ApiError = { error: string; status: number; code?: string };

// Authed fetch wrapper.
// - Pulls the access token from the current Supabase session and sends it as
//   `Authorization: Bearer <jwt>` (web/src/lib/supabase/server.ts honors this).
// - Throws an ApiError on non-2xx so callers can `try/catch`.
// - Caller passes the expected response type as the generic.
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const res = await fetch(url, { ...init, headers });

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
