import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";

// Server-side Supabase client. Supports two auth modes transparently:
//
//   - Web: cookie-based session via @supabase/ssr. The cookies are kept in
//     sync by proxy.ts (Next.js middleware) so server components and API
//     routes see a consistent session.
//
//   - Mobile / any non-cookie client: pass an `Authorization: Bearer <jwt>`
//     header. We then build a plain @supabase/supabase-js client with that
//     JWT pinned as the auth header. Supabase honors it for both
//     `auth.getUser()` (validates + returns the user) and for downstream
//     PostgREST queries (RLS sees `auth.uid()` from the JWT). No cookie
//     plumbing is required for this path.
//
// If both a Bearer header AND cookies are present, Bearer wins. This is a
// deterministic choice — in practice only one is set per client.
export async function createClient() {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");

  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const jwt = authHeader.slice(7).trim();
    return createJsClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
  }

  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server component — cookie writes are no-ops, handled by middleware
          }
        },
      },
    },
  );
}
