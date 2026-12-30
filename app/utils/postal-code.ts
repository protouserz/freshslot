import type { PostalCodeMode } from "../types/schedule";

export const MAX_POSTAL_CODES = 500;
export const MAX_POSTAL_CODE_LENGTH = 12;

export const DEFAULT_POSTAL_PROMPT =
  "Enter your postal code to check delivery availability.";
export const DEFAULT_POSTAL_BLOCKED =
  "Sorry, we don't deliver to that postal code yet.";

/**
 * Normalize a customer postal code for matching: uppercase, alphanumerics
 * only (so "M5V 2T6", "m5v-2t6" and "M5V2T6" all match).
 */
export function normalizePostalCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}

/**
 * Normalize a merchant pattern. A single trailing "*" is a prefix wildcard
 * (e.g. "902*" matches every ZIP starting with 902). Anything else is exact.
 */
export function normalizePostalPattern(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return null;
  const wildcard = trimmed.endsWith("*");
  const body = trimmed
    .replace(/\*+$/g, "")
    .replace(/[^A-Z0-9]/g, "");
  if (!body) return null;
  if (body.length > MAX_POSTAL_CODE_LENGTH) return null;
  if (trimmed.slice(0, -1).includes("*")) return null;
  return wildcard ? `${body}*` : body;
}

export function normalizePostalPatterns(raw: unknown): string[] {
  const values = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/[\r\n,;]+/)
      : [];

  const result: string[] = [];
  for (const value of values) {
    const pattern = normalizePostalPattern(value);
    if (!pattern) continue;
    if (!result.includes(pattern)) result.push(pattern);
  }
  return result.slice(0, MAX_POSTAL_CODES);
}

export function matchesPostalPattern(code: string, pattern: string): boolean {
  if (pattern.endsWith("*")) {
    return code.startsWith(pattern.slice(0, -1));
  }
  return code === pattern;
}

/**
 * Decide whether a postal code is serviceable for a schedule.
 * - "off": no restriction.
 * - "allow": code must match one of the allowlist patterns (empty = allow all).
 * - "block": code must not match any blocklist pattern.
 */
export function isPostalCodeAllowed(
  mode: PostalCodeMode,
  patterns: string[],
  rawCode: string,
): boolean {
  if (mode === "off") return true;
  const normalizedPatterns = normalizePostalPatterns(patterns);
  if (normalizedPatterns.length === 0) return true;
  const code = normalizePostalCode(rawCode);
  const matched = normalizedPatterns.some((pattern) =>
    matchesPostalPattern(code, pattern),
  );
  if (mode === "allow") return Boolean(code) && matched;
  return !code || !matched;
}
