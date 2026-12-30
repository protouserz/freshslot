import { describe, expect, it } from "vitest";
import { commonHolidayDates, holidaysForYear } from "./holidays";
import { isShopPaused, isValidPauseDate } from "./shop-pause";
import { shortFulfillmentLabel } from "./fulfillment";

describe("shop pause mode", () => {
  it("validates pause dates", () => {
    expect(isValidPauseDate("2026-12-31")).toBe(true);
    expect(isValidPauseDate("2026-02-30")).toBe(false);
    expect(isValidPauseDate("")).toBe(false);
  });

  it("pauses through the chosen date inclusive", () => {
    expect(isShopPaused({ pauseOrdersUntil: "2026-12-31" }, "2026-12-29")).toBe(
      true,
    );
    expect(isShopPaused({ pauseOrdersUntil: "2026-12-31" }, "2026-12-31")).toBe(
      true,
    );
    expect(isShopPaused({ pauseOrdersUntil: "2026-12-31" }, "2027-01-01")).toBe(
      false,
    );
  });

  it("is not paused when empty or invalid", () => {
    expect(isShopPaused({ pauseOrdersUntil: "" }, "2026-12-29")).toBe(false);
    expect(isShopPaused({ pauseOrdersUntil: "garbage" }, "2026-12-29")).toBe(
      false,
    );
    expect(isShopPaused({}, "2026-12-29")).toBe(false);
  });
});

describe("holiday presets", () => {
  it("computes 2026 US retail holidays", () => {
    const holidays = holidaysForYear(2026);
    const byName = Object.fromEntries(
      holidays.map((holiday) => [holiday.name, holiday.date]),
    );
    expect(byName["New Year's Day"]).toBe("2026-01-01");
    expect(byName["Memorial Day"]).toBe("2026-05-25");
    expect(byName["Independence Day"]).toBe("2026-07-04");
    expect(byName["Labor Day"]).toBe("2026-09-07");
    expect(byName["Thanksgiving"]).toBe("2026-11-26");
    expect(byName["Christmas Eve"]).toBe("2026-12-24");
    expect(byName["Christmas Day"]).toBe("2026-12-25");
  });

  it("merges multiple years sorted and unique", () => {
    const dates = commonHolidayDates([2026, 2027]);
    expect(dates).toContain("2026-12-25");
    expect(dates).toContain("2027-01-01");
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(dates).size).toBe(dates.length);
  });
});

describe("fulfillment labels", () => {
  it("supports delivery, pickup, and shipping", () => {
    expect(shortFulfillmentLabel("delivery")).toBe("Delivery");
    expect(shortFulfillmentLabel("pickup")).toBe("Pickup");
    expect(shortFulfillmentLabel("shipping")).toBe("Shipping");
  });
});
