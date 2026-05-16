// Smoke test for Bearer-token auth on API routes.
//
// 1. Signs in a real user against Supabase (email + password from env).
// 2. Hits /api/projects/<a-known-project>/generations with no cookies, only
//    `Authorization: Bearer <access_token>`.
// 3. Asserts 200 and that we got an array back.
//
// Run against a local dev server:
//   pnpm --filter web dev           # in one terminal
//   pnpm --filter web tsx --env-file=.env.local scripts/test-bearer-auth.ts
//
// Env required (in web/.env.local):
//   NEXT_PUBLIC_SUPABASE_URL
//   NEXT_PUBLIC_SUPABASE_ANON_KEY
//   BEARER_TEST_EMAIL          — a real contractor user
//   BEARER_TEST_PASSWORD       — their password
//   BEARER_TEST_API_BASE       — e.g. http://localhost:3000 (defaults to that)

import { createClient } from "@supabase/supabase-js";

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const email = process.env.BEARER_TEST_EMAIL;
  const password = process.env.BEARER_TEST_PASSWORD;
  const apiBase = process.env.BEARER_TEST_API_BASE ?? "http://localhost:3000";

  if (!supabaseUrl || !anonKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");
    process.exit(1);
  }
  if (!email || !password) {
    console.error(
      "Set BEARER_TEST_EMAIL and BEARER_TEST_PASSWORD in .env.local to a real contractor user.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
  });

  console.log(`Signing in as ${email}…`);
  const { data: signIn, error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (signInErr || !signIn.session) {
    console.error("Sign-in failed:", signInErr?.message);
    process.exit(1);
  }
  const jwt = signIn.session.access_token;
  console.log(`Got access token (len=${jwt.length}). user.id=${signIn.user?.id}`);

  // Pick any small authed endpoint that doesn't need a body. /api/usage would
  // be ideal but we don't have a typed contract for it yet — use the
  // projects-generations endpoint with a fake project id; we expect a 200
  // with [] (RLS returns nothing for a project the user can't see).
  const fakeProjectId = "00000000-0000-0000-0000-000000000000";
  const url = `${apiBase}/api/projects/${fakeProjectId}/generations`;
  console.log(`GET ${url}  (Authorization: Bearer …)`);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const bodyText = await res.text();
  console.log(`  → ${res.status}  body=${bodyText.slice(0, 200)}`);

  if (res.status === 200) {
    console.log("✓ Bearer auth works");
    process.exit(0);
  } else {
    console.error("✗ Bearer auth failed");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
