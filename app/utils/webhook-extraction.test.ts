import { describe, expect, it } from "vitest";
import { extractScheduledOrderData } from "./order-webhook.server";
import { resolvePlanFromSubscriptionWebhook } from "./subscription-webhook.server";

describe("extractScheduledOrderData", () => {
  it("reads delivery properties from line items and note attributes", () => {
    const result = extractScheduledOrderData({
      id: 9001,
      name: "#1001",
      total_price: "64.50",
      currency: "USD",
      note_attributes: [
        { name: "Delivery date", value: "2026-12-24" },
        { name: "Delivery method", value: "Local delivery" },
      ],
      customer: { first_name: "Ada", last_name: "Lovelace" },
      line_items: [
        {
          title: "Holiday Cake",
          quantity: 2,
          properties: [
            { name: "Delivery date", value: "2026-12-24" },
            { name: "Delivery time", value: "09:00–10:00" },
            { name: "FreshSlot schedule", value: "sched_abc" },
            { name: "Delivery method", value: "Store pickup" },
          ],
        },
        {
          title: "Cookies",
          quantity: 1,
        },
      ],
    });

    expect(result).toEqual({
      orderId: "gid://shopify/Order/9001",
      scheduleId: "sched_abc",
      deliveryDate: "2026-12-24",
      deliverySlot: "09:00–10:00",
      orderName: "#1001",
      customerName: "Ada Lovelace",
      totalPrice: "64.50",
      currencyCode: "USD",
      lineItemsSummary: "Holiday Cake ×2, Cookies ×1",
      fulfillmentType: "pickup",
    });
  });

  it("falls back to note attributes and shipping name", () => {
    const result = extractScheduledOrderData({
      id: 9002,
      order_number: 42,
      current_total_price: "12.00",
      presentment_currency: "CAD",
      note_attributes: [
        { name: "Delivery date", value: "2027-01-05" },
        { name: "Delivery time", value: "13:00–14:00" },
        { name: "FreshSlot schedule", value: "sched_xyz" },
        { name: "Delivery method", value: "Local delivery" },
      ],
      shipping_address: { name: "Grace Hopper" },
      line_items: [],
    });
    expect(result).toMatchObject({
      orderId: "gid://shopify/Order/9002",
      orderName: "#42",
      customerName: "Grace Hopper",
      totalPrice: "12.00",
      currencyCode: "CAD",
      fulfillmentType: "delivery",
      deliverySlot: "13:00–14:00",
    });
  });

  it("returns null when delivery data is missing or invalid", () => {
    expect(extractScheduledOrderData({ name: "#1" })).toBeNull();
    expect(
      extractScheduledOrderData({
        id: 5,
        note_attributes: [{ name: "Delivery date", value: "2026-02-31" }],
      }),
    ).toBeNull();
    expect(
      extractScheduledOrderData({
        id: 6,
        note_attributes: [
          { name: "Delivery date", value: "2026-12-24" },
          { name: "FreshSlot schedule", value: "../bad" },
        ],
      }),
    ).toBeNull();
  });

  it("drops invalid delivery slot values but keeps the order", () => {
    const result = extractScheduledOrderData({
      id: 7,
      note_attributes: [
        { name: "Delivery date", value: "2026-12-24" },
        { name: "Delivery time", value: "<script>alert(1)</script>" },
        { name: "FreshSlot schedule", value: "sched_1" },
      ],
    });
    expect(result?.deliverySlot).toBeNull();
    expect(result?.fulfillmentType).toBe("delivery");
  });
});

describe("resolvePlanFromSubscriptionWebhook", () => {
  it("maps active / accepted statuses to Pro", () => {
    expect(resolvePlanFromSubscriptionWebhook({ status: "ACTIVE" })).toBe("pro");
    expect(
      resolvePlanFromSubscriptionWebhook({
        app_subscription: { status: "ACCEPTED" },
      }),
    ).toBe("pro");
  });

  it("maps cancelled / expired statuses to Free", () => {
    for (const status of [
      "CANCELLED",
      "CANCELED",
      "DECLINED",
      "EXPIRED",
      "FROZEN",
    ]) {
      expect(resolvePlanFromSubscriptionWebhook({ status })).toBe("free");
    }
  });

  it("leaves unknown statuses untouched", () => {
    expect(resolvePlanFromSubscriptionWebhook({ status: "PENDING" })).toBeNull();
    expect(resolvePlanFromSubscriptionWebhook({})).toBeNull();
  });
});
