import { describe, expect, it } from "vitest";
import { applySecurityHeaders, SECURITY_HEADERS } from "./security-headers.server";

describe("security headers", () => {
  it("sets baseline headers on an empty Headers object", () => {
    const headers = applySecurityHeaders(new Headers());
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(headers.get("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    expect(headers.get("X-DNS-Prefetch-Control")).toBe("off");
  });

  it("does not set X-Frame-Options so the embedded admin can frame the app", () => {
    const headers = applySecurityHeaders(new Headers());
    expect(headers.has("X-Frame-Options")).toBe(false);
    expect(Object.keys(SECURITY_HEADERS)).not.toContain("X-Frame-Options");
  });

  it("preserves existing values such as CSP frame-ancestors", () => {
    const headers = new Headers();
    headers.set("Content-Security-Policy", "frame-ancestors https://admin.shopify.com");
    headers.set("X-Content-Type-Options", "custom");
    applySecurityHeaders(headers);
    expect(headers.get("Content-Security-Policy")).toBe(
      "frame-ancestors https://admin.shopify.com",
    );
    expect(headers.get("X-Content-Type-Options")).toBe("custom");
  });
});
