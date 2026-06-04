// In-memory signed-URL cache. Same (bucket, path) gets the same URL back
// across consecutive requests on the same Node process — so the browser's
// HTTP cache and Vercel's image-optimization CDN cache hit instead of
// re-downloading the underlying image on every dashboard / project load.
//
// Why this matters: Supabase signs URLs by embedding a JWT in `?token=...`.
// Two calls produce two different JWTs even for the exact same file, so the
// browser treats them as different resources and downloads them fresh. By
// caching the URL until it's near expiry, all subsequent renders within
// the cache window reuse the same URL → instant load from cache.
//
// Bounds: serverless instances stay warm ~15min on Vercel; the cache is
// per-instance. Worst case is a cold start (cache miss, one slow load,
// then warm). Memory pressure is negligible — URLs are ~500 bytes and we
// cap the cache size below.

import type { SupabaseClient } from "@supabase/supabase-js";

const TTL_SEC = 12 * 60 * 60; // 12h — generous window per signed URL
const REFRESH_THRESHOLD_MS = 4 * 60 * 60 * 1000; // re-sign when <4h left
const MAX_ENTRIES = 5_000;

type Entry = { url: string; expiresAt: number };
const cache = new Map<string, Entry>();

function key(bucket: string, path: string): string {
  return `${bucket}/${path}`;
}

/**
 * Returns a signed URL for the given object, cached across calls within its
 * lifetime. Falls back to a fresh sign if the cached entry is missing or
 * close to expiry.
 */
export async function getCachedSignedUrl(
  client: SupabaseClient,
  bucket: string,
  path: string,
): Promise<string> {
  if (!path) return "";

  const k = key(bucket, path);
  const now = Date.now();
  const cached = cache.get(k);
  if (cached && cached.expiresAt - now > REFRESH_THRESHOLD_MS) {
    return cached.url;
  }

  const { data } = await client.storage.from(bucket).createSignedUrl(path, TTL_SEC);
  const signedUrl = data?.signedUrl ?? "";
  if (!signedUrl) return cached?.url ?? "";

  // Simple eviction: when cache hits the cap, drop the oldest entry. Maps
  // preserve insertion order, so the first key is the oldest.
  if (cache.size >= MAX_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }

  cache.set(k, { url: signedUrl, expiresAt: now + TTL_SEC * 1000 });
  return signedUrl;
}

/**
 * Drop a cached URL for a path. Call this whenever you overwrite the file at
 * that path (preprocess/enhance commit paths) so the next render signs a
 * fresh URL — otherwise the browser would keep serving the cached old image
 * under the same URL for hours.
 *
 * In-process only; cross-instance staleness can briefly happen on Vercel
 * but resolves on the next page navigation that lands on an unaffected
 * instance.
 */
export function invalidateCachedSignedUrl(bucket: string, path: string): void {
  if (!path) return;
  cache.delete(key(bucket, path));
}

