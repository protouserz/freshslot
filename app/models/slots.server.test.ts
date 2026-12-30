import { describe, expect, it } from "vitest";
import type { SerializedSchedule } from "../types/schedule";
import {
  effectiveCutoffForDate,
  generateSlotsForDay,
  planAvailableDays,
  resolvePrepHours,
} from "./slots.server";
import { weekdayForIso } from "../utils/time";

function makeSchedule(
  overrides: Partial<SerializedSchedule> = {},
): SerializedSchedule {
  return {
    id: "sched_1",
    shop: "test.myshopify.com",
    title: "Local delivery",
    status: "active",
    templateType: "custom",
    timezone: "UTC",
    operatingDays: [0, 1, 2, 3, 4, 5, 6],
    cutoffTime: "11:00",
    cutoffTimes: {},
    sameDayEnabled: true,
    prepHours: 1,
    dailyCapacity: 10,
    slotCapacity: 0,
    slotDurationMin: 60,
    slotStartHour: 9,
    slotEndHour: 12,
    bookingHorizonDays: 5,
    fulfillmentType: "delivery",
    locationLabel: "",
    blackoutDates: [],
    dateOverrides: {},
    productIds: [],
    collectionIds: [],
    productOverrides: {},
    postalCodeMode: "off",
    postalCodes: [],
    postalCodeMessage: "",
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

// 2026-06-10 is a Wednesday.
const WEDNESDAY_10_AM = new Date("2026-06-10T10:00:00Z");

describe("effectiveCutoffForDate", () => {
  it("prefers date override, then weekday cutoff, then default", () => {
    const schedule = makeSchedule({
      cutoffTime: "11:00",
      cutoffTimes: { "3": "09:30" },
      dateOverrides: { "2026-06-11": { cutoffTime: "14:00" } },
    });
    expect(effectiveCutoffForDate(schedule, "2026-06-10")).toBe("09:30");
    expect(effectiveCutoffForDate(schedule, "2026-06-11")).toBe("14:00");
    expect(effectiveCutoffForDate(schedule, "2026-06-12")).toBe("11:00");
  });
});

describe("resolvePrepHours", () => {
  it("uses product override when present", () => {
    const schedule = makeSchedule({
      prepHours: 24,
      productOverrides: {
        "gid://shopify/Product/123": { prepHours: 6 },
      },
    });
    expect(
      resolvePrepHours(schedule, "gid://shopify/Product/123"),
    ).toBe(6);
    expect(resolvePrepHours(schedule, "gid://shopify/Product/999")).toBe(24);
    expect(resolvePrepHours(schedule)).toBe(24);
  });
});

describe("generateSlotsForDay", () => {
  it("generates labelled slots and enforces lead time", () => {
    const schedule = makeSchedule({ slotStartHour: 9, slotEndHour: 12 });
    const slots = generateSlotsForDay(schedule, {
      isoDate: "2026-06-10",
      earliestMs: Date.parse("2026-06-10T10:30:00Z"),
    });
    expect(slots.map((slot) => slot.label)).toEqual([
      "09:00–10:00",
      "10:00–11:00",
      "11:00–12:00",
    ]);
    expect(slots.map((slot) => slot.available)).toEqual([false, false, true]);
  });

  it("applies per-slot capacity and remaining counts", () => {
    const schedule = makeSchedule({ slotCapacity: 2 });
    const slots = generateSlotsForDay(schedule, {
      isoDate: "2026-06-10",
      earliestMs: 0,
      bookedBySlot: { "09:00–10:00": 2, "10:00–11:00": 1 },
      remainingCapacity: 5,
    });
    expect(slots[0]).toMatchObject({
      available: false,
      remaining: 0,
    });
    expect(slots[1]).toMatchObject({ available: true, remaining: 1 });
    expect(slots[2]).toMatchObject({ available: true, remaining: 2 });
  });

  it("respects slot duration and non-divisible ranges", () => {
    const schedule = makeSchedule({
      slotStartHour: 9,
      slotEndHour: 11,
      slotDurationMin: 45,
    });
    const slots = generateSlotsForDay(schedule, { earliestMs: 0 });
    // 9:00–9:45, 9:45–10:30; 10:30–11:15 would exceed end hour.
    expect(slots).toHaveLength(2);
    expect(slots[1].label).toBe("09:45–10:30");
  });
});

describe("planAvailableDays", () => {
  it("includes today before cutoff and respects prep lead time", () => {
    const result = planAvailableDays(makeSchedule(), {
      now: WEDNESDAY_10_AM,
    });
    expect(result.today).toBe("2026-06-10");
    expect(result.days[0].date).toBe("2026-06-10");
    const todaySlots = result.days[0].slots;
    expect(todaySlots.find((s) => s.label.startsWith("09:00"))?.available).toBe(
      false,
    );
    expect(todaySlots.find((s) => s.label.startsWith("10:00"))?.available).toBe(
      false,
    );
    // prepHours=1 => earliest 11:00 UTC, so the 11:00 slot is bookable.
    expect(todaySlots.find((s) => s.label.startsWith("11:00"))?.available).toBe(
      true,
    );
  });

  it("hides today when now is past the cutoff and reports cutoff ISO", () => {
    const result = planAvailableDays(makeSchedule(), {
      now: new Date("2026-06-10T11:30:00Z"),
    });
    expect(result.days[0].date).toBe("2026-06-11");
    expect(result.todayCutoffAt).toBeNull();
    expect(result.earliestDate).toBe("2026-06-11");
  });

  it("reports todayCutoffAt before cutoff", () => {
    const result = planAvailableDays(makeSchedule(), {
      now: WEDNESDAY_10_AM,
    });
    expect(result.todayCutoffAt).toBe("2026-06-10T11:00:00.000Z");
  });

  it("applies per-weekday cutoff overrides", () => {
    const earlier = planAvailableDays(
      makeSchedule({ cutoffTimes: { "3": "09:00" } }),
      { now: WEDNESDAY_10_AM },
    );
    expect(earlier.days[0].date).toBe("2026-06-11");

    const later = planAvailableDays(
      makeSchedule({ cutoffTimes: { "3": "12:00" } }),
      { now: WEDNESDAY_10_AM },
    );
    expect(later.days[0].date).toBe("2026-06-10");
    expect(later.days[0].cutoffTime).toBe("12:00");
  });

  it("honors blackout dates and date overrides", () => {
    const schedule = makeSchedule({
      operatingDays: [1], // Mondays only
      bookingHorizonDays: 10,
      blackoutDates: ["2026-06-15"],
      dateOverrides: {
        "2026-06-10": { capacity: 2, cutoffTime: "12:00", note: "Special hours" },
        "2026-06-15": { capacity: 5, note: "Opened for holiday orders" },
        "2026-06-17": { closed: true },
      },
    });
    const result = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
    });

    const overrideOpen = result.days.find((d) => d.date === "2026-06-10");
    expect(overrideOpen).toMatchObject({
      capacity: 2,
      remainingCapacity: 2,
      cutoffTime: "12:00",
      note: "Special hours",
    });

    // Opened on Monday despite blackout.
    const unblackout = result.days.find((d) => d.date === "2026-06-15");
    expect(unblackout).toMatchObject({
      capacity: 5,
      note: "Opened for holiday orders",
    });

    // Closed override removes a normally open Wednesday.
    expect(result.days.find((d) => d.date === "2026-06-17")).toBeUndefined();
  });

  it("skips today when same-day orders are disabled unless an override opens it", () => {
    const disabled = planAvailableDays(
      makeSchedule({ sameDayEnabled: false }),
      { now: WEDNESDAY_10_AM },
    );
    expect(disabled.days[0].date).toBe("2026-06-11");

    const overridden = planAvailableDays(
      makeSchedule({
        sameDayEnabled: false,
        dateOverrides: { "2026-06-10": { capacity: 4 } },
      }),
      { now: WEDNESDAY_10_AM },
    );
    expect(overridden.days[0].date).toBe("2026-06-10");
  });

  it("enforces daily and per-slot capacity from bookings", () => {
    const schedule = makeSchedule({ dailyCapacity: 3, slotCapacity: 1 });
    const fullDay = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      bookings: {
        "2026-06-10": { total: 3, bySlot: {} },
      },
    });
    expect(fullDay.days.find((d) => d.date === "2026-06-10")).toBeUndefined();

    const partial = planAvailableDays(schedule, {
      now: new Date("2026-06-10T09:00:00Z"),
      bookings: {
        "2026-06-10": {
          total: 1,
          bySlot: { "11:00–12:00": 1 },
        },
        "2026-06-11": { total: 0, bySlot: { "11:00–12:00": 1 } },
      },
    });
    const today = partial.days.find((d) => d.date === "2026-06-10");
    expect(today?.remainingCapacity).toBe(2);
    const blocked = today?.slots.find((s) => s.value === "11:00–12:00");
    expect(blocked).toMatchObject({ available: false, remaining: 0 });

    // Thursday has daily capacity but one slot at cap: day still shown.
    const tomorrow = partial.days.find((d) => d.date === "2026-06-11");
    expect(tomorrow).toBeDefined();
    expect(tomorrow?.slots.find((s) => s.value === "11:00–12:00")?.available).toBe(
      false,
    );
  });

  it("adds more lead time for products with prep overrides", () => {
    const schedule = makeSchedule({
      prepHours: 24,
      slotStartHour: 9,
      slotEndHour: 14,
      productOverrides: {
        "gid://shopify/Product/55": { prepHours: 2 },
      },
    });
    const base = planAvailableDays(schedule, { now: WEDNESDAY_10_AM });
    expect(base.days[0].date).toBe("2026-06-11");

    const withProduct = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      productId: "gid://shopify/Product/55",
    });
    expect(withProduct.days[0].date).toBe("2026-06-10");
    const availableSlots =
      withProduct.days[0].slots.filter((slot) => slot.available) ?? [];
    expect(availableSlots.every((slot) => slot.value >= "12:00")).toBe(true);
    expect(availableSlots.length).toBeGreaterThan(0);
  });

  it("clamps horizon to the schedule booking horizon and option", () => {
    const schedule = makeSchedule({
      bookingHorizonDays: 4,
      operatingDays: [0, 1, 2, 3, 4, 5, 6],
    });
    const result = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      horizonDays: 30,
    });
    expect(result.days).toHaveLength(4);
    expect(result.days.at(-1)?.date).toBe("2026-06-13");

    const shorter = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      horizonDays: 2,
    });
    expect(shorter.days).toHaveLength(2);
  });

  it("passes through fulfillment type and location label", () => {
    const result = planAvailableDays(
      makeSchedule({
        fulfillmentType: "pickup",
        locationLabel: "123 Market St",
      }),
      { now: WEDNESDAY_10_AM },
    );
    expect(result.fulfillmentType).toBe("pickup");
    expect(result.locationLabel).toBe("123 Market St");
    expect(result.scheduleId).toBe("sched_1");
  });

  it("computes local dates and cutoffs in the schedule timezone", () => {
    const schedule = makeSchedule({ timezone: "America/New_York" });
    // 09:30 EDT = 13:30 UTC, before the 11:00 local cutoff.
    const before = planAvailableDays(schedule, {
      now: new Date("2026-06-10T13:30:00Z"),
    });
    expect(before.today).toBe("2026-06-10");
    expect(before.days[0].date).toBe("2026-06-10");

    // 11:30 EDT = 15:30 UTC, after cutoff.
    const after = planAvailableDays(schedule, {
      now: new Date("2026-06-10T15:30:00Z"),
    });
    expect(after.days[0].date).toBe("2026-06-11");
  });
});

describe("competitor parity rules", () => {
  it("supports shipping fulfillment mode in plans", () => {
    const result = planAvailableDays(
      makeSchedule({ fulfillmentType: "shipping" }),
      { now: WEDNESDAY_10_AM },
    );
    expect(result.fulfillmentType).toBe("shipping");
    expect(result.days.length).toBeGreaterThan(0);
  });

  it("applies per-product cutoff, available days, and disabled state", () => {
    const schedule = makeSchedule({
      cutoffTime: "11:00",
      prepHours: 1,
      productOverrides: {
        "gid://shopify/Product/1": {
          prepHours: 1,
          cutoffTime: "09:30",
          availableDays: [5], // Fridays only
        },
        "gid://shopify/Product/2": {
          prepHours: 1,
          disabled: true,
        },
        "gid://shopify/Product/3": {
          prepHours: 1,
          cutoffTime: "14:00",
        },
      },
    });

    expect(
      effectiveCutoffForDate(schedule, "2026-06-10", "gid://shopify/Product/1"),
    ).toBe("09:30");
    expect(
      effectiveCutoffForDate(schedule, "2026-06-10", "gid://shopify/Product/3"),
    ).toBe("14:00");

    const fridayOnly = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      productId: "gid://shopify/Product/1",
    });
    expect(fridayOnly.days.length).toBeGreaterThan(0);
    expect(fridayOnly.days.every((day) => weekdayForIso(day.date) === 5)).toBe(
      true,
    );

    const disabled = planAvailableDays(schedule, {
      now: WEDNESDAY_10_AM,
      productId: "gid://shopify/Product/2",
    });
    expect(disabled.days).toEqual([]);
    expect(disabled.disabled).toBe(true);
  });
});
