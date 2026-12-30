import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  isValidDeliveryDate,
  isValidSlotLabel,
  parseBlackoutDates,
  parseBoolean,
  parseBoundedInt,
  parseCollectionIds,
  parseCutoffTimes,
  parseDateOverrides,
  parseFulfillmentType,
  parseLocationLabel,
  parseOperatingDays,
  parseProductIds,
  parseStatus,
  parseTemplateType,
  parseTime,
  parseTimezone,
} from "./validation.server";

async function expectResponseError(fn: () => unknown): Promise<string> {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(Response);
    const response = error as Response;
    expect(response.status).toBe(400);
    return await response.text();
  }
  throw new Error("Expected function to throw a Response");
}

describe("validation primitives", () => {
  it("validates status, template, and fulfillment type", () => {
    expect(parseStatus("active")).toBe("active");
    expect(parseStatus(undefined)).toBe("draft");
    expect(parseTemplateType("bakery")).toBe("bakery");
    expect(parseFulfillmentType("pickup")).toBe("pickup");
    expect(parseFulfillmentType("shipping")).toBe("shipping");
    expect(parseFulfillmentType(undefined)).toBe("delivery");
  });

  it("rejects invalid enum values", async () => {
    await expectResponseError(() => parseStatus("archived"));
    await expectResponseError(() => parseTemplateType("unknown"));
    await expectResponseError(() => parseFulfillmentType("drone"));
  });

  it("parses times, timezones, and location labels", () => {
    expect(parseTime("09:30", "cutoff")).toBe("09:30");
    expect(parseTime("09:30:00", "cutoff")).toBe("09:30");
    expect(parseTimezone("America/Toronto")).toBe("America/Toronto");
    expect(parseLocationLabel("  12 Oak Ave ")).toBe("12 Oak Ave");
    expect(parseLocationLabel("")).toBe("");
  });

  it("rejects invalid times, timezones, and labels", async () => {
    expect(await expectResponseError(() => parseTime("25:00", "cutoff"))).toContain(
      "Invalid cutoff",
    );
    expect(await expectResponseError(() => parseTimezone("Mars/Olympus"))).toContain(
      "Invalid timezone",
    );
    expect(
      await expectResponseError(() => parseLocationLabel("x".repeat(121))),
    ).toContain("120 characters or fewer");
  });
});

describe("parseOperatingDays", () => {
  it("parses arrays and JSON strings, dedupes, and sorts", () => {
    expect(parseOperatingDays([3, 1, 3, "5"])).toEqual([1, 3, 5]);
    expect(parseOperatingDays("[1,2,4]")).toEqual([1, 2, 4]);
    expect(parseOperatingDays([0])).toEqual([0]);
  });

  it("rejects empty or out-of-range days", async () => {
    expect(await expectResponseError(() => parseOperatingDays([]))).toContain(
      "at least one operating day",
    );
    expect(
      await expectResponseError(() => parseOperatingDays([1, 7])),
    ).toContain("Invalid operating days");
  });
});

describe("resource targeting parsers", () => {
  it("parses product and collection IDs from JSON and newline input", () => {
    expect(
      parseProductIds('["gid://shopify/Product/123","456"]'),
    ).toEqual([
      "gid://shopify/Product/123",
      "gid://shopify/Product/456",
    ]);
    expect(parseProductIds("123\n456\n123")).toEqual([
      "gid://shopify/Product/123",
      "gid://shopify/Product/456",
    ]);
    expect(parseCollectionIds("789")).toEqual([
      "gid://shopify/Collection/789",
    ]);
    expect(parseProductIds("[]")).toEqual([]);
    expect(parseProductIds(null)).toEqual([]);
  });

  it("rejects invalid resource GIDs", async () => {
    expect(
      await expectResponseError(() => parseProductIds("not-a-gid")),
    ).toContain("product ID format");
    expect(
      await expectResponseError(() =>
        parseCollectionIds('["gid://shopify/Product/123"]'),
      ),
    ).toContain("collection ID format");
  });
});

describe("dates and overrides", () => {
  it("validates delivery dates and slot labels", () => {
    expect(isValidDeliveryDate("2026-02-28")).toBe(true);
    expect(isValidDeliveryDate("2026-02-30")).toBe(false);
    expect(isValidDeliveryDate("2026-13-01")).toBe(false);
    expect(isValidDeliveryDate("not-a-date")).toBe(false);
    expect(isValidSlotLabel("09:00–10:00")).toBe(true);
    expect(isValidSlotLabel("09:00-10:00")).toBe(false);
    expect(isValidSlotLabel("9am")).toBe(false);
    expect(isValidSlotLabel("09:00–10:00; drop table")).toBe(false);
  });

  it("parses blackout dates from arrays and JSON strings", () => {
    expect(
      parseBlackoutDates('["2026-12-25","2027-01-01","2026-12-25"]'),
    ).toEqual(["2026-12-25", "2027-01-01"]);
    expect(parseBlackoutDates(["2026-12-25"])).toEqual(["2026-12-25"]);
    expect(parseBlackoutDates("")).toEqual([]);
  });

  it("rejects invalid blackout dates", async () => {
    expect(
      await expectResponseError(() => parseBlackoutDates('["2026-02-31"]')),
    ).toContain("Invalid blackout date format");
  });

  it("parses date overrides from JSON", () => {
    expect(
      parseDateOverrides(
        JSON.stringify({
          "2026-12-24": {
            capacity: 25,
            cutoffTime: "12:00",
            note: "Holiday hours",
          },
          "2026-12-25": { closed: true },
        }),
      ),
    ).toEqual({
      "2026-12-24": {
        capacity: 25,
        cutoffTime: "12:00",
        note: "Holiday hours",
      },
      "2026-12-25": { closed: true },
    });
    expect(parseDateOverrides("{}")).toEqual({});
  });

  it("rejects invalid date overrides", async () => {
    expect(
      await expectResponseError(() =>
        parseDateOverrides(JSON.stringify({ "not-a-date": { closed: true } })),
      ),
    ).toContain("Invalid date");
    expect(
      await expectResponseError(() =>
        parseDateOverrides(JSON.stringify({ "2026-12-24": { capacity: 0 } })),
      ),
    ).toContain("between 1 and 10000");
    expect(
      await expectResponseError(() =>
        parseDateOverrides(JSON.stringify({ "2026-12-24": { cutoffTime: "25:00" } })),
      ),
    ).toContain("HH:MM");
    // Entries with no recognized options are ignored.
    expect(parseDateOverrides(JSON.stringify({ "2026-12-24": {} }))).toEqual({});
  });

  it("parses per-weekday cutoff times", () => {
    expect(parseCutoffTimes(JSON.stringify({ "1": "09:00", "5": "14:30" }))).toEqual({
      "1": "09:00",
      "5": "14:30",
    });
    expect(parseCutoffTimes("{}")).toEqual({});
  });

  it("rejects invalid weekday cutoff times", async () => {
    expect(
      await expectResponseError(() =>
        parseCutoffTimes(JSON.stringify({ "8": "09:00" })),
      ),
    ).toContain("Invalid weekday cutoff day");
    expect(
      await expectResponseError(() =>
        parseCutoffTimes(JSON.stringify({ "1": "99:99" })),
      ),
    ).toContain("Invalid weekday cutoff time");
  });
});

describe("numbers, booleans, and escaping", () => {
  it("parses bounded integers", () => {
    expect(parseBoundedInt("15", "Prep hours", 1, 720)).toBe(15);
    expect(parseBoundedInt(20, "Daily capacity", 1, 1000)).toBe(20);
  });

  it("rejects out-of-range or non-integer values", async () => {
    expect(
      await expectResponseError(() => parseBoundedInt("0", "Prep hours", 1, 720)),
    ).toContain("Prep hours");
    expect(
      await expectResponseError(() =>
        parseBoundedInt("abc", "Prep hours", 1, 720),
      ),
    ).toContain("Prep hours");
    expect(
      await expectResponseError(() =>
        parseBoundedInt("12.5", "Prep hours", 1, 720),
      ),
    ).toContain("must be an integer between");
  });

  it("parses booleans with defaults", () => {
    expect(parseBoolean("true", false)).toBe(true);
    expect(parseBoolean("on", false)).toBe(true);
    expect(parseBoolean("false", true)).toBe(false);
    expect(parseBoolean(null, true)).toBe(true);
  });

  it("escapes HTML", () => {
    expect(escapeHtml(`<script>"x" & 'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;",
    );
  });
});
