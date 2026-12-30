type CacheEntry = {
  expiresAt: number;
  body: string;
};

export const PROXY_CACHE_TTL_MS = 15_000;
export const PROXY_CACHE_MAX_ENTRIES = 500;
export const PROXY_CACHE_CONTROL =
  "private, max-age=15, stale-while-revalidate=30";

const cache = new Map<string, CacheEntry>();

export function readProxyCache(key: string, now = Date.now()): string | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= now) {
    cache.delete(key);
    return null;
  }
  return hit.body;
}

export function writeProxyCache(
  key: string,
  body: string,
  now = Date.now(),
  ttlMs = PROXY_CACHE_TTL_MS,
): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= PROXY_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { body, expiresAt: now + ttlMs });
}

export function clearProxyCache(prefix?: string): void {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

export function proxyShopPrefix(shop: string): string {
  return `slots:${shop}:`;
}

export function invalidateShopProxyCache(shop: string): void {
  clearProxyCache(proxyShopPrefix(shop));
}
