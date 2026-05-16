// Shared helpers for Vitest API specs.

import { E2E, userAReady, userBReady } from "../helpers/env";
import { createAuthedClient } from "../helpers/supa";

export function anonFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  if (!headers.has("content-type") && init.body && typeof init.body === "string") {
    headers.set("content-type", "application/json");
  }
  return fetch(`${E2E.baseUrl}${path}`, { ...init, headers });
}

export async function ifUserAReady<T>(fn: (a: Awaited<ReturnType<typeof createAuthedClient>>) => Promise<T>): Promise<T | "skip"> {
  if (!userAReady()) return "skip";
  const a = await createAuthedClient(E2E.userA);
  return fn(a);
}

export async function ifUserBReady<T>(fn: (b: Awaited<ReturnType<typeof createAuthedClient>>) => Promise<T>): Promise<T | "skip"> {
  if (!userBReady()) return "skip";
  const b = await createAuthedClient(E2E.userB);
  return fn(b);
}

export { userAReady, userBReady };
