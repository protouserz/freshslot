import { describe, expect, it } from "vitest";
import { sameTargeting } from "./schedule-policy";
import { normalizePickerItem, toCollectionGid, toProductGid } from "./resources";
import {
  billingReturnUrl,
  buildExitIframePath,
  formatBillingError,
  getShopifyAppPricingUrl,
  usesShopifyAppPricingSubscriptions,
} from "../billing-session.server";
import {
  formatPlanPrice,
  getBillingSummary,
  isBillingPlan,
  isProPlan,
  normalizeStoredPlan,
  planScheduleLimit,
} from "../billing.server";
import {
  getShopifyPlanForTier,
  getTierForShopifyPlan,
  SHOPIFY_BILLING_PLANS,
} from "../billing.shopify";

describe("sameTargeting", () => {
  const empty = { productIds: [], collectionIds: [], productOverrides: {} };

  it("treats empty and order-insensitive sets as equal", () => {
    expect(sameTargeting(empty, { ...empty })).toBe(true);
    expect(
      sameTargeting(
        {
          productIds: ["a", "b"],
          collectionIds: ["c"],
          productOverrides: {
            p1: { prepHours: 12 },
            p2: { prepHours: 24 },
          },
        },
        {
          productIds: ["b", "a", "a"],
          collectionIds: ["c"],
          productOverrides: {
            p2: { prepHours: 24 },
            p1: { prepHours: 12 },
          },
        },
      ),
    ).toBe(true);
  });

  it("detects changed product, collection, or prep overrides", () => {
    expect(
      sameTargeting(empty, { ...empty, productIds: ["a"] }),
    ).toBe(false);
    expect(
      sameTargeting(empty, { ...empty, collectionIds: ["c"] }),
    ).toBe(false);
    expect(
      sameTargeting(
        { ...empty, productOverrides: { p1: { prepHours: 12 } } },
        { ...empty, productOverrides: { p1: { prepHours: 24 } } },
      ),
    ).toBe(false);
  });
});

describe("resource helpers", () => {
  it("normalizes App Bridge picker items and GIDs", () => {
    expect(
      normalizePickerItem({
        id: "gid://shopify/Product/1",
        title: "Cake",
        images: [{ originalSrc: "https://cdn/a.jpg", altText: "Cake photo" }],
      }),
    ).toEqual({
      id: "gid://shopify/Product/1",
      title: "Cake",
      imageUrl: "https://cdn/a.jpg",
      imageAlt: "Cake photo",
    });
    expect(
      normalizePickerItem({ id: "gid://shopify/Product/2" }),
    ).toEqual({ id: "gid://shopify/Product/2", title: "gid://shopify/Product/2" });
    expect(toProductGid("123")).toBe("gid://shopify/Product/123");
    expect(toProductGid("gid://shopify/Product/123")).toBe(
      "gid://shopify/Product/123",
    );
    expect(toProductGid("gid://shopify/Collection/123")).toBeNull();
    expect(toCollectionGid("456")).toBe("gid://shopify/Collection/456");
    expect(toCollectionGid(null)).toBeNull();
  });
});

describe("billing helpers", () => {
  it("normalizes plans and computes limits", () => {
    expect(normalizeStoredPlan("starter")).toBe("pro");
    expect(normalizeStoredPlan("scale")).toBe("pro");
    expect(normalizeStoredPlan("pro")).toBe("pro");
    expect(normalizeStoredPlan("free")).toBe("free");
    expect(normalizeStoredPlan("other")).toBe("free");
    expect(isBillingPlan("pro")).toBe(true);
    expect(isBillingPlan("starter")).toBe(false);
    expect(isProPlan("pro")).toBe(true);
    expect(isProPlan("free")).toBe(false);
    expect(planScheduleLimit("free")).toBe(1);
    expect(planScheduleLimit("pro")).toBe(Infinity);
    expect(formatPlanPrice("free")).toBe("$0");
    expect(formatPlanPrice("pro")).toBe("$9.99");
  });

  it("summarizes billing and maps Shopify plan names", () => {
    const summary = getBillingSummary("pro", 12);
    expect(summary).toMatchObject({
      plan: "pro",
      planLabel: "Pro",
      monthlyPrice: 9.99,
      ordersScheduled: 12,
      isPro: true,
      scheduleLimit: Infinity,
    });
    expect(summary.features.length).toBeGreaterThan(0);
    expect(getShopifyPlanForTier("pro")).toBe(SHOPIFY_BILLING_PLANS.PRO);
    expect(getShopifyPlanForTier("free")).toBeNull();
    expect(getTierForShopifyPlan(SHOPIFY_BILLING_PLANS.PRO)).toBe("pro");
    expect(getTierForShopifyPlan(SHOPIFY_BILLING_PLANS.STARTER)).toBe("pro");
    expect(getTierForShopifyPlan("Unknown")).toBeNull();
  });

  it("builds exit-iframe handoff and return URLs", () => {
    const request = new Request(
      "https://app.example.com/app/billing?shop=test.myshopify.com&host=abc",
    );
    expect(billingReturnUrl(request)).toBe("https://freshslot.example.com/app/billing");
    const path = buildExitIframePath(
      request,
      "test.myshopify.com",
      "https://admin.shopify.com/store/test/charges/confirm",
    );
    expect(path).toContain("/auth/exit-iframe?");
    expect(path).toContain("shop=test.myshopify.com");
    expect(path).toContain("host=abc");
    expect(path).toContain(
      "exitIframe=https%3A%2F%2Fadmin.shopify.com%2Fstore%2Ftest%2Fcharges%2Fconfirm",
    );
    expect(getShopifyAppPricingUrl("test.myshopify.com")).toContain(
      "admin.shopify.com/store/test/charges/freshslot/pricing_plans",
    );
    expect(usesShopifyAppPricingSubscriptions([])).toBe(false);
    expect(usesShopifyAppPricingSubscriptions(["FreshSlot Pro"])).toBe(false);
    expect(usesShopifyAppPricingSubscriptions(["Managed Plan"])).toBe(true);
  });

  it("formats billing errors", () => {
    expect(formatBillingError(new Error("boom"))).toBe("boom");
    expect(formatBillingError("bad")).toBe(
      "Unable to start billing. Please try again.",
    );
    expect(formatBillingError(new Error("Managed pricing is required"))).toContain(
      "Shopify App Pricing",
    );
  });
});
