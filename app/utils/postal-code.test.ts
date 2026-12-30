import { describe, expect, it } from "vitest";
import {
  isPostalCodeAllowed,
  matchesPostalPattern,
  normalizePostalCode,
  normalizePostalPattern,
  normalizePostalPatterns,
} from "./postal-code";

describe("postal code normalization", () => {
  it("uppercases and strips spaces/hyphens", () => {
    expect(normalizePostalCode("m5v 2t6")).toBe("M5V2T6");
    expect(normalizePostalCode("90210-1234")).toBe("902101234");
    expect(normalizePostalCode("  ")).toBe("");
    expect(normalizePostalCode(null)).toBe("");
  });

  it("normalizes patterns with optional prefix wildcard", () => {
    expect(normalizePostalPattern(" m5v* ")).toBe("M5V*");
    expect(normalizePostalPattern("90210")).toBe("90210");
    expect(normalizePostalPattern("*902")).toBeNull();
    expect(normalizePostalPattern("9*0*")).toBeNull();
    expect(normalizePostalPattern("")).toBeNull();
    expect(normalizePostalPattern("!!!")).toBeNull();
  });

  it("dedupes and splits textarea patterns", () => {
    expect(normalizePostalPatterns("m5v\nM5V*\n 90210 , 90210")).toEqual([
      "M5V",
      "M5V*",
      "90210",
    ]);
    expect(normalizePostalPatterns(["SW1A*", "sw1a*"])).toEqual(["SW1A*"]);
  });

  it("matches exact and prefix patterns", () => {
    expect(matchesPostalPattern("90210", "90210")).toBe(true);
    expect(matchesPostalPattern("902101234", "90210")).toBe(false);
    expect(matchesPostalPattern("902101234", "902*")).toBe(true);
    expect(matchesPostalPattern("10001", "902*")).toBe(false);
  });
});

describe("isPostalCodeAllowed", () => {
  it("is unrestricted when off", () => {
    expect(isPostalCodeAllowed("off", [], "")).toBe(true);
    expect(isPostalCodeAllowed("off", ["90210"], "10001")).toBe(true);
  });

  it("allowlist requires a match", () => {
    expect(isPostalCodeAllowed("allow", ["90210", "M5V*"], "90210")).toBe(true);
    expect(isPostalCodeAllowed("allow", ["90210", "M5V*"], "m5v 2t6")).toBe(
      true,
    );
    expect(isPostalCodeAllowed("allow", ["90210"], "10001")).toBe(false);
    expect(isPostalCodeAllowed("allow", ["90210"], "")).toBe(false);
  });

  it("empty allowlist means no restriction", () => {
    expect(isPostalCodeAllowed("allow", [], "10001")).toBe(true);
  });

  it("blocklist rejects matches", () => {
    expect(isPostalCodeAllowed("block", ["100*"], "10001")).toBe(false);
    expect(isPostalCodeAllowed("block", ["100*"], "90210")).toBe(true);
    expect(isPostalCodeAllowed("block", ["10001"], "")).toBe(true);
  });
});
