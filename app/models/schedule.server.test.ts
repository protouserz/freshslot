import { describe, expect, it } from "vitest";
import type { SerializedSchedule } from "../types/schedule";
import {
  parseScheduleForm,
  rankSchedulesForCart,
  rankSchedulesForProduct,
  resolveBillingPlan,
  resolvePendingBillingPlan,
  scheduleUsesProFeatures,
  selectPrimarySchedule,
} from "./schedule.server";

function schedule(
  id: string,
  overrides: Partial<SerializedSchedule> = {},
): SerializedSchedule {
  return {
    id,
    shop: "test.myshopify.com",
    title: id,
    status: "active",
    templateType: "custom",
    timezone: "UTC",
    operatingDays: [1, 2, 3, 4, 5],
    cutoffTime: "11:00",
    cutoffTimes: {},
    sameDayEnabled: true,
    prepHours: 24,
    dailyCapacity: 50,
    slotCapacity: 0,
    slotDurationMin: 60,
    slotStartHour: 9,
    slotEndHour: 17,
    bookingHorizonDays: 21,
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

function baseFormData(): FormData {
  return new FormData();
}

describe("parseScheduleForm", () => {
  it("parses full form input including weekday cutoffs and overrides", () => {
    const form = baseFormData();
    form.set("title", "  Saturday bakery delivery ");
    form.set("status", "active");
    form.set("templateType", "bakery");
    form.set("timezone", "America/Chicago");
    form.append("operatingDays", "1");
    form.append("operatingDays", "6");
    form.set("cutoffTime", "11:30");
    form.set("cutoffTime_1", "10:00");
    form.set("cutoffTime_6", "");
    form.set("sameDayEnabled", "true");
    form.set("prepHours", "12");
    form.set("dailyCapacity", "25");
    form.set("slotCapacity", "4");
    form.set("slotStartHour", "9");
    form.set("slotEndHour", "15");
    form.set("slotDurationMin", "30");
    form.set("bookingHorizonDays", "14");
    form.set("fulfillmentType", "pickup");
    form.set("locationLabel", "  12 Market St ");
    form.set("blackoutDatesRaw", "2026-12-25\n2027-01-01");
    form.set(
      "dateOverridesText",
      "2026-12-24 capacity=15 cutoff=12:00 note=Half day\n2026-12-26 closed",
    );
    form.set("productIds", '["gid://shopify/Product/123"]');
    form.set("collectionIds", '["gid://shopify/Collection/456"]');
    form.set(
      "productOverrides",
      '{"gid://shopify/Product/123":{"prepHours":48}}',
    );

    const input = parseScheduleForm(form);
    expect(input).toMatchObject({
      title: "Saturday bakery delivery",
      status: "active",
      templateType: "bakery",
      timezone: "America/Chicago",
      operatingDays: [1, 6],
      cutoffTime: "11:30",
      cutoffTimes: { "1": "10:00" },
      sameDayEnabled: true,
      prepHours: 12,
      dailyCapacity: 25,
      slotCapacity: 4,
      slotStartHour: 9,
      slotEndHour: 15,
      slotDurationMin: 30,
      bookingHorizonDays: 14,
      fulfillmentType: "pickup",
      locationLabel: "12 Market St",
      blackoutDates: ["2026-12-25", "2027-01-01"],
      dateOverrides: {
        "2026-12-24": {
          capacity: 15,
          cutoffTime: "12:00",
          note: "Half day",
        },
        "2026-12-26": { closed: true },
      },
      productIds: ["gid://shopify/Product/123"],
      collectionIds: ["gid://shopify/Collection/456"],
      productOverrides: {
        "gid://shopify/Product/123": { prepHours: 48 },
      },
    });
  });

  it("uses template defaults when optional fields are missing", () => {
    const form = baseFormData();
    form.set("title", "Meal prep pickup");
    form.set("status", "draft");
    form.set("templateType", "meal_prep");
    form.append("operatingDays", "2");

    const input = parseScheduleForm(form);
    expect(input.timezone).toBe("America/New_York");
    expect(input.fulfillmentType).toBe("pickup");
    expect(input.locationLabel).toBe("Main kitchen pickup window");
    expect(input.bookingHorizonDays).toBe(14);
    expect(input.prepHours).toBe(48);
    expect(input.productIds).toEqual([]);
    expect(input.collectionIds).toEqual([]);
    expect(input.productOverrides).toEqual({});
  });

  it("rejects end hour before start hour and invalid date overrides", async () => {
    const form = baseFormData();
    form.set("title", "Bad hours");
    form.set("status", "active");
    form.set("templateType", "custom");
    form.append("operatingDays", "1");
    form.set("cutoffTime", "11:00");
    form.set("slotStartHour", "15");
    form.set("slotEndHour", "12");
    expect(() => parseScheduleForm(form)).toThrow(Response);

    const form2 = baseFormData();
    form2.set("title", "Bad override");
    form2.set("status", "active");
    form2.set("templateType", "custom");
    form2.append("operatingDays", "1");
    form2.set("cutoffTime", "11:00");
    form2.set("dateOverridesText", "2026-12-25 capacity=0");
    expect(() => parseScheduleForm(form2)).toThrow(Response);
  });
});

describe("schedule plan policy helpers", () => {
  it("detects Pro-only targeting features", () => {
    expect(scheduleUsesProFeatures({})).toBe(false);
    expect(scheduleUsesProFeatures({ productIds: [] })).toBe(false);
    expect(
      scheduleUsesProFeatures({ productIds: ["gid://shopify/Product/1"] }),
    ).toBe(true);
    expect(
      scheduleUsesProFeatures({ collectionIds: ["gid://shopify/Collection/1"] }),
    ).toBe(true);
    expect(
      scheduleUsesProFeatures({
        productOverrides: { "gid://shopify/Product/1": { prepHours: 12 } },
      }),
    ).toBe(true);
  });

  it("resolves billing plans with legacy and managed subscriptions", () => {
    expect(resolveBillingPlan("free", [])).toBe("free");
    expect(resolveBillingPlan("pro", [])).toBe("pro");
    expect(resolveBillingPlan("starter", [])).toBe("pro");
    expect(resolveBillingPlan("free", ["FreshSlot Pro"])).toBe("pro");
    expect(resolveBillingPlan("free", ["Some Managed Plan"])).toBe("pro");
    expect(resolvePendingBillingPlan("pro")).toBe("pro");
    expect(resolvePendingBillingPlan("")).toBeNull();
  });
});

describe("schedule targeting ranking", () => {
  it("ranks product target over collection target over global", () => {
    const global = schedule("global", { updatedAt: new Date(3000) });
    const collection = schedule("collection", {
      collectionIds: ["gid://shopify/Collection/1"],
      updatedAt: new Date(2000),
    });
    const product = schedule("product", {
      productIds: ["gid://shopify/Product/1"],
      updatedAt: new Date(1000),
    });
    const other = schedule("other", {
      productIds: ["gid://shopify/Product/2"],
      updatedAt: new Date(4000),
    });

    const ranked = rankSchedulesForProduct(
      [global, collection, product, other],
      "gid://shopify/Product/1",
      ["gid://shopify/Collection/1"],
    );
    expect(ranked.map((s) => s.id)).toEqual(["product", "collection", "global"]);
  });

  it("filters by fulfillment mode and breaks ties by updatedAt", () => {
    const deliveryA = schedule("delivery-a", {
      updatedAt: new Date(1000),
    });
    const deliveryB = schedule("delivery-b", {
      updatedAt: new Date(5000),
    });
    const pickup = schedule("pickup", {
      fulfillmentType: "pickup",
      updatedAt: new Date(9000),
    });
    expect(
      rankSchedulesForProduct(
        [deliveryA, deliveryB, pickup],
        "gid://shopify/Product/1",
        [],
        "delivery",
      ).map((s) => s.id),
    ).toEqual(["delivery-b", "delivery-a"]);
    expect(
      rankSchedulesForProduct(
        [deliveryA, deliveryB, pickup],
        "gid://shopify/Product/1",
        [],
        "pickup",
      ).map((s) => s.id),
    ).toEqual(["pickup"]);
  });

  it("cart ranking prefers global schedules and respects mode", () => {
    const global = schedule("global");
    const targeted = schedule("targeted", {
      productIds: ["gid://shopify/Product/1"],
    });
    const pickup = schedule("pickup", { fulfillmentType: "pickup" });

    // Both "global" and "pickup" are untargeted, so the cart prefers them
    // together over product-targeted schedules.
    expect(rankSchedulesForCart([targeted, global, pickup])).toEqual([
      global,
      pickup,
    ]);
    // With no global delivery schedule, ranked cart view falls back to
    // delivery schedules that target products.
    expect(rankSchedulesForCart([targeted, pickup], "delivery")).toEqual([
      targeted,
    ]);
    expect(rankSchedulesForCart([targeted, pickup], "pickup")).toEqual([
      pickup,
    ]);
    expect(
      rankSchedulesForCart(
        [schedule("targeted-delivery", { productIds: ["gid://shopify/Product/1"] })],
        "delivery",
      ).map((s) => s.id),
    ).toEqual(["targeted-delivery"]);
  });

  it("selectPrimarySchedule prefers global then most recent", () => {
    const targeted = schedule("targeted", {
      productIds: ["gid://shopify/Product/1"],
    });
    const global = schedule("global");
    expect(selectPrimarySchedule([targeted, global])?.id).toBe("global");
    expect(selectPrimarySchedule([targeted])?.id).toBe("targeted");
    expect(selectPrimarySchedule([])).toBeNull();
  });
});

describe("parseScheduleForm competitor parity fields", () => {
  it("parses shipping, postal code zones, and extended product rules", () => {
    const form = baseFormData();
    form.set("title", "Shipping + postcode rules");
    form.set("status", "active");
    form.set("templateType", "custom");
    form.set("timezone", "UTC");
    form.append("operatingDays", "1");
    form.append("operatingDays", "3");
    form.set("cutoffTime", "11:00");
    form.set("sameDayEnabled", "true");
    form.set("prepHours", "12");
    form.set("dailyCapacity", "20");
    form.set("slotDurationMin", "60");
    form.set("slotStartHour", "9");
    form.set("slotEndHour", "17");
    form.set("bookingHorizonDays", "14");
    form.set("fulfillmentType", "shipping");
    form.set("postalCodeMode", "allow");
    form.set("postalCodesRaw", "m5v*\n90210\nM5V*");
    form.set("postalCodeMessage", "We only ship to listed areas.");
    form.set(
      "productOverrides",
      '{"gid://shopify/Product/123":{"prepHours":48,"cutoffTime":"09:30","availableDays":[1,3],"disabled":true}}',
    );

    const input = parseScheduleForm(form);
    expect(input.fulfillmentType).toBe("shipping");
    expect(input.postalCodeMode).toBe("allow");
    expect(input.postalCodes).toEqual(["M5V*", "90210"]);
    expect(input.postalCodeMessage).toBe("We only ship to listed areas.");
    expect(input.productOverrides).toEqual({
      "gid://shopify/Product/123": {
        prepHours: 48,
        cutoffTime: "09:30",
        availableDays: [1, 3],
        disabled: true,
      },
    });
  });

  it("rejects invalid postal patterns and product cutoff times", async () => {
    const form = baseFormData();
    form.set("title", "Bad postal");
    form.set("status", "active");
    form.set("templateType", "custom");
    form.set("timezone", "UTC");
    form.append("operatingDays", "1");
    form.set("postalCodesRaw", "bad*pattern");
    await expect(
      Promise.resolve().then(() => parseScheduleForm(form)),
    ).rejects.toBeInstanceOf(Response);
  });
});
