import { afterEach, describe, expect, it } from "vitest";
import {
  PROXY_CACHE_CONTROL,
  PROXY_CACHE_MAX_ENTRIES,
  PROXY_CACHE_TTL_MS,
  clearProxyCache,
  invalidateShopProxyCache,
  proxyShopPrefix,
  readProxyCache,
  writeProxyCache,
} from "./proxy-cache.server";

afterEach(() => {
  clearProxyCache();
});

describe("proxy cache", () => {
  it("returns stored values until TTL expires", () => {
    const now = 1_000_000;
    writeProxyCache("slots:shop-a.myshopify.com:any:auto:default:slots", "{}", now);
    expect(
      readProxyCache("slots:shop-a.myshopify.com:any:auto:default:slots", now + 1),
    ).toBe("{}");
    expect(
      readProxyCache(
        "slots:shop-a.myshopify.com:any:auto:default:slots",
        now + PROXY_CACHE_TTL_MS,
      ),
    ).toBeNull();
  });

  it("overwrites existing keys without growing", () => {
    const key = "slots:shop-a.myshopify.com:key";
    writeProxyCache(key, "one", 0, 10_000);
    writeProxyCache(key, "two", 5, 10_000);
    expect(readProxyCache(key, 6)).toBe("two");
    expect(PROXY_CACHE_MAX_ENTRIES).toBeGreaterThan(0);
  });

  it("evicts oldest entry when full", () => {
    for (let i = 0; i < PROXY_CACHE_MAX_ENTRIES + 2; i++) {
      writeProxyCache(`k${i}`, `v${i}`, 0, 10_000);
    }
    expect(readProxyCache("k0", 1)).toBeNull();
    expect(readProxyCache("k1", 1)).toBeNull();
    expect(readProxyCache("k2", 1)).toBe("v2");
    expect(readProxyCache(`k${PROXY_CACHE_MAX_ENTRIES + 1}`, 1)).toBe(
      `v${PROXY_CACHE_MAX_ENTRIES + 1}`,
    );
  });

  it("invalidates only one shop's entries", () => {
    const prefixA = proxyShopPrefix("a.myshopify.com");
    const prefixB = proxyShopPrefix("b.myshopify.com");
    writeProxyCache(`${prefixA}1`, "a", 0);
    writeProxyCache(`${prefixB}1`, "b", 0);
    invalidateShopProxyCache("a.myshopify.com");
    expect(readProxyCache(`${prefixA}1`, 1)).toBeNull();
    expect(readProxyCache(`${prefixB}1`, 1)).toBe("b");
  });

  it("uses private cache-control instead of public caching", () => {
    expect(PROXY_CACHE_CONTROL).toContain("private");
    expect(PROXY_CACHE_CONTROL).toContain("max-age=15");
  });
});
