import { describe, expect, it } from "vitest";
import { csvEscape, ordersToCsv } from "./orders-csv";

describe("ordersToCsv", () => {
  it("escapes quotes, commas, and newlines", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvEscape("a, b")).toBe('"a, b"');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
    expect(csvEscape(null)).toBe("");
  });

  it("builds a CSV with headers and escaped rows", () => {
    const csv = ordersToCsv([
      {
        orderName: "#1001",
        customerName: "Ada, Lovelace",
        deliveryDate: "2026-12-24",
        deliverySlot: "09:00–10:00",
        fulfillmentType: "delivery",
        lineItemsSummary: 'Cake "Deluxe" ×1',
        totalPrice: "45.00",
        currencyCode: "USD",
        status: "scheduled",
      },
      {
        orderName: "#1002",
        customerName: "Grace Hopper",
        deliveryDate: "2026-12-24",
        deliverySlot: null,
        fulfillmentType: "pickup",
        lineItemsSummary: "Cookies ×2",
        totalPrice: "18.00",
        currencyCode: "USD",
        status: "cancelled",
      },
    ]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Order,Customer,Delivery Date,Time Slot,Fulfillment,Items,Total,Currency,Status",
    );
    expect(lines[1]).toBe(
      '#1001,"Ada, Lovelace",2026-12-24,09:00–10:00,delivery,"Cake ""Deluxe"" ×1",45.00,USD,scheduled',
    );
    expect(lines[2]).toBe(
      "#1002,Grace Hopper,2026-12-24,,pickup,Cookies ×2,18.00,USD,cancelled",
    );
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("handles empty lists", () => {
    expect(ordersToCsv([])).toBe(
      "Order,Customer,Delivery Date,Time Slot,Fulfillment,Items,Total,Currency,Status\r\n",
    );
  });
});
