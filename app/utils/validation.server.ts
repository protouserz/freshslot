import type {
  CutoffTimes,
  DateOverrides,
  FulfillmentType,
  PostalCodeMode,
  TemplateType,
} from "../types/schedule";
import {
  FULFILLMENT_TYPES,
  POSTAL_CODE_MODES,
  TEMPLATE_TYPES as TEMPLATE_TYPE_SET,
} from "../types/schedule";
import {
  MAX_POSTAL_CODES,
  normalizePostalPattern,
} from "./postal-code";

const MAX_TIMEZONE_LENGTH = 64;
const MAX_RESOURCE_IDS = 500;
const MAX_BLACKOUT_DATES = 365;
const MAX_DATE_OVERRIDES = 366;
const MAX_LOCATION_LENGTH = 120;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PRODUCT_GID_PATTERN = /^gid:\/\/shopify\/Product\/\d+$/;
const COLLECTION_GID_PATTERN = /^gid:\/\/shopify\/Collection\/\d+$/;

const STATUSES = new Set(["draft", "active"]);

export type { TemplateType };

export function sanitizeString(value: unknown, maxLength: number): string {
  if (typeof value !== "string") {
    throw new Response("Invalid text input", { status: 400 });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    throw new Response("Invalid text length", { status: 400 });
  }
  return trimmed;
}

export function parseOptionalText(value: unknown, maxLength: number): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") {
    throw new Response("Invalid text input", { status: 400 });
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new Response(`Text must be ${maxLength} characters or fewer`, {
      status: 400,
    });
  }
  return trimmed;
}

export function parseStatus(value: unknown): "draft" | "active" {
  const status = String(value ?? "draft");
  if (!STATUSES.has(status)) {
    throw new Response("Invalid status", { status: 400 });
  }
  return status as "draft" | "active";
}

export function parseTemplateType(value: unknown): TemplateType {
  const template = String(value ?? "custom");
  if (!TEMPLATE_TYPE_SET.has(template as TemplateType)) {
    throw new Response("Invalid template type", { status: 400 });
  }
  return template as TemplateType;
}

export function parseFulfillmentType(value: unknown): FulfillmentType {
  const fulfillment = String(value ?? "delivery");
  if (!FULFILLMENT_TYPES.has(fulfillment as FulfillmentType)) {
    throw new Response("Invalid fulfillment type", { status: 400 });
  }
  return fulfillment as FulfillmentType;
}

export function parsePostalCodeMode(value: unknown): PostalCodeMode {
  if (value === null || value === undefined || value === "") return "off";
  const mode = String(value);
  if (!POSTAL_CODE_MODES.has(mode as PostalCodeMode)) {
    throw new Response("Invalid postal code rule mode", { status: 400 });
  }
  return mode as PostalCodeMode;
}

export function parsePostalCodes(value: unknown): string[] {
  let raw: unknown = value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "" || trimmed === "[]") return [];
    if (trimmed.startsWith("[")) {
      try {
        raw = JSON.parse(trimmed);
      } catch {
        throw new Response("Invalid postal code patterns", { status: 400 });
      }
    } else {
      raw = trimmed.split(/[\r\n,;]+/);
    }
  }
  if (raw === null || raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Response("Invalid postal code patterns", { status: 400 });
  }
  if (raw.length > MAX_POSTAL_CODES) {
    throw new Response("Too many postal code patterns selected", {
      status: 400,
    });
  }

  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") {
      throw new Response("Invalid postal code pattern", { status: 400 });
    }
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const pattern = normalizePostalPattern(trimmed);
    if (!pattern) {
      throw new Response(`Invalid postal code pattern: ${trimmed}`, {
        status: 400,
      });
    }
    if (!result.includes(pattern)) result.push(pattern);
  }
  return result;
}

export function parseLocationLabel(value: unknown): string {
  return parseOptionalText(value ?? "", MAX_LOCATION_LENGTH);
}

export function parseTime(value: unknown, fieldName: string): string {
  const raw = String(value ?? "").trim();
  const time = raw.length >= 5 ? raw.slice(0, 5) : raw;
  if (!TIME_PATTERN.test(time)) {
    throw new Response(`Invalid ${fieldName}. Use HH:MM (24-hour).`, {
      status: 400,
    });
  }
  return time;
}

export function parseTimezone(value: unknown): string {
  const tz = sanitizeString(value ?? "America/New_York", MAX_TIMEZONE_LENGTH);
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    throw new Response("Invalid timezone", { status: 400 });
  }
  return tz;
}

function parseJsonArray(value: unknown, errorMessage: string): unknown[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "" || trimmed === "[]") return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (!Array.isArray(parsed)) {
          throw new Response(errorMessage, { status: 400 });
        }
        return parsed;
      } catch (error) {
        if (error instanceof Response) throw error;
        throw new Response(errorMessage, { status: 400 });
      }
    }
    // Product picker submits newline-separated IDs.
    return trimmed
      .split(/[\r\n,]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  throw new Response(errorMessage, { status: 400 });
}

export function parseOperatingDays(value: unknown): number[] {
  let days: unknown;
  if (typeof value === "string") {
    try {
      days = JSON.parse(value);
    } catch {
      throw new Response("Invalid operating days", { status: 400 });
    }
  } else {
    days = value;
  }

  if (!Array.isArray(days) || days.length === 0) {
    throw new Response("Select at least one operating day", { status: 400 });
  }

  const parsed = days.map((day) => Number(day));
  if (
    parsed.some(
      (day) => !Number.isInteger(day) || day < 0 || day > 6 || Number.isNaN(day),
    )
  ) {
    throw new Response("Invalid operating days", { status: 400 });
  }

  return [...new Set(parsed)].sort((a, b) => a - b);
}

function parseResourceIds(
  value: unknown,
  options: {
    gidPattern: RegExp;
    gidPrefix: string;
    label: string;
  },
): string[] {
  const ids = parseJsonArray(value, `Invalid ${options.label} selection`);
  if (ids.length > MAX_RESOURCE_IDS) {
    throw new Response(`Too many ${options.label}s selected`, { status: 400 });
  }

  const result: string[] = [];
  for (const rawId of ids) {
    if (typeof rawId !== "string" && typeof rawId !== "number") {
      throw new Response(`Invalid ${options.label} ID format`, { status: 400 });
    }
    const valueString = String(rawId).trim();
    if (!valueString) continue;
    const gid = /^\d+$/.test(valueString)
      ? `${options.gidPrefix}${valueString}`
      : valueString;
    if (!options.gidPattern.test(gid)) {
      throw new Response(`Invalid ${options.label} ID format`, { status: 400 });
    }
    if (!result.includes(gid)) result.push(gid);
  }

  return result;
}

export function parseProductIds(value: unknown): string[] {
  return parseResourceIds(value, {
    gidPattern: PRODUCT_GID_PATTERN,
    gidPrefix: "gid://shopify/Product/",
    label: "product",
  });
}

export function parseCollectionIds(value: unknown): string[] {
  return parseResourceIds(value, {
    gidPattern: COLLECTION_GID_PATTERN,
    gidPrefix: "gid://shopify/Collection/",
    label: "collection",
  });
}

export function parseBlackoutDates(value: unknown): string[] {
  let dates: unknown;
  if (typeof value === "string") {
    if (value.trim() === "" || value === "[]") return [];
    try {
      dates = JSON.parse(value);
    } catch {
      throw new Response("Invalid blackout dates", { status: 400 });
    }
  } else if (Array.isArray(value)) {
    dates = value;
  } else if (value === null || value === undefined) {
    dates = [];
  } else {
    throw new Response("Invalid blackout dates", { status: 400 });
  }

  if (!Array.isArray(dates)) {
    throw new Response("Invalid blackout dates", { status: 400 });
  }

  if (dates.length > MAX_BLACKOUT_DATES) {
    throw new Response("Too many blackout dates", { status: 400 });
  }

  const result: string[] = [];
  for (const date of dates) {
    if (typeof date !== "string" || !isValidDeliveryDate(date)) {
      throw new Response("Invalid blackout date format (YYYY-MM-DD)", {
        status: 400,
      });
    }
    if (!result.includes(date)) result.push(date);
  }

  return result;
}

export function parseDateOverrides(value: unknown): DateOverrides {
  let raw: unknown = value;
  if (typeof value === "string") {
    if (value.trim() === "" || value === "{}") return {};
    try {
      raw = JSON.parse(value);
    } catch {
      throw new Response("Invalid date overrides", { status: 400 });
    }
  }
  if (raw === null || raw === undefined) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Response("Invalid date overrides", { status: 400 });
  }

  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > MAX_DATE_OVERRIDES) {
    throw new Response("Too many date overrides (maximum 366)", {
      status: 400,
    });
  }

  const result: DateOverrides = {};
  for (const [date, valueForDate] of entries) {
    if (!isValidDeliveryDate(date)) {
      throw new Response("Invalid date override date (YYYY-MM-DD)", {
        status: 400,
      });
    }
    if (
      valueForDate === null ||
      typeof valueForDate !== "object" ||
      Array.isArray(valueForDate)
    ) {
      throw new Response("Invalid date override entry", { status: 400 });
    }

    const rawOverride = valueForDate as Record<string, unknown>;
    const override: DateOverrides[string] = {};
    if (rawOverride.closed === true) {
      override.closed = true;
    }
    if (rawOverride.capacity !== undefined && rawOverride.capacity !== "") {
      override.capacity = parseBoundedInt(
        rawOverride.capacity,
        "Date override capacity",
        1,
        10000,
      );
    }
    if (
      rawOverride.cutoffTime !== undefined &&
      rawOverride.cutoffTime !== null &&
      rawOverride.cutoffTime !== ""
    ) {
      override.cutoffTime = parseTime(
        rawOverride.cutoffTime,
        "date override cutoff",
      );
    }
    if (rawOverride.note !== undefined && rawOverride.note !== null) {
      const note = parseOptionalText(rawOverride.note, 120);
      if (note) override.note = note;
    }
    if (Object.keys(override).length > 0) {
      result[date] = override;
    }
  }

  return result;
}

export function parseCutoffTimes(value: unknown): CutoffTimes {
  let raw: unknown = value;
  if (typeof value === "string") {
    if (value.trim() === "" || value === "{}") return {};
    try {
      raw = JSON.parse(value);
    } catch {
      throw new Response("Invalid weekday cutoffs", { status: 400 });
    }
  }
  if (raw === null || raw === undefined) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Response("Invalid weekday cutoffs", { status: 400 });
  }

  const result: CutoffTimes = {};
  for (const [weekday, cutoff] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    if (!/^[0-6]$/.test(weekday)) {
      throw new Response("Invalid weekday cutoff day", { status: 400 });
    }
    if (cutoff === null || cutoff === undefined || cutoff === "") continue;
    result[weekday] = parseTime(cutoff, "weekday cutoff time");
  }
  return result;
}

export function parseBoundedInt(
  value: unknown,
  fieldName: string,
  min: number,
  max: number,
): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new Response(
      `${fieldName} must be an integer between ${min} and ${max}`,
      { status: 400 },
    );
  }
  return num;
}

export function parseBoolean(value: unknown, defaultValue: boolean): boolean {
  if (value === null || value === undefined || value === "") {
    return defaultValue;
  }
  const str = String(value).toLowerCase();
  return str === "true" || str === "1" || str === "on";
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isValidDeliveryDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidSlotLabel(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d–([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
