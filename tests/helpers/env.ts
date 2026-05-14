// Loaded once. All test helpers read from here so missing-env failures
// happen in a single place with a clear message.

import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.test" });
loadEnv({ path: ".env.local", override: false });

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(
      `Missing required env var: ${name}. Copy .env.test.example to .env.test and fill it in.`,
    );
  }
  return v;
}

export function optionalEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const E2E = {
  baseUrl: process.env.E2E_BASE_URL || "http://localhost:3000",
  userA: {
    email: process.env.E2E_USER_A_EMAIL || "",
    password: process.env.E2E_USER_A_PASSWORD || "",
    businessId: process.env.E2E_USER_A_BUSINESS_ID || "",
  },
  userB: {
    email: process.env.E2E_USER_B_EMAIL || "",
    password: process.env.E2E_USER_B_PASSWORD || "",
    businessId: process.env.E2E_USER_B_BUSINESS_ID || "",
  },
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || "",
    password: process.env.E2E_ADMIN_PASSWORD || "",
  },
  skipRealAi: process.env.SKIP_REAL_AI === "1",
  skipRealMaps: process.env.SKIP_REAL_MAPS === "1",
  fixtureProjectId: process.env.E2E_FIXTURE_PROJECT_ID || "",
} as const;

export function userAReady(): boolean {
  return !!(E2E.userA.email && E2E.userA.password);
}
export function userBReady(): boolean {
  return !!(E2E.userB.email && E2E.userB.password);
}
export function adminReady(): boolean {
  return !!(E2E.admin.email && E2E.admin.password);
}
