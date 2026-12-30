import { BillingInterval } from "@shopify/shopify-app-react-router/server";
import type { BillingConfigSubscriptionLineItemPlan } from "@shopify/shopify-api";
import {
  LEGACY_SHOPIFY_PLAN_PRICES,
  PLAN_PRICES,
  type BillingPlan,
} from "./billing.plans";

export type { BillingPlan };

export const SHOPIFY_BILLING_PLANS = {
  /** Legacy plans kept configured so existing subscribers can be read/cancelled. */
  STARTER: "FreshSlot Starter",
  SCALE: "FreshSlot Growth",
  PRO: "FreshSlot Pro",
} as const;

export type ShopifyBillingPlanName =
  (typeof SHOPIFY_BILLING_PLANS)[keyof typeof SHOPIFY_BILLING_PLANS];

export const BILLING_PLAN_BY_TIER: Record<
  Exclude<BillingPlan, "free">,
  ShopifyBillingPlanName
> = {
  pro: SHOPIFY_BILLING_PLANS.PRO,
};

export const ALL_SHOPIFY_BILLING_PLANS: ShopifyBillingPlanName[] = [
  SHOPIFY_BILLING_PLANS.STARTER,
  SHOPIFY_BILLING_PLANS.SCALE,
  SHOPIFY_BILLING_PLANS.PRO,
];

export function getShopifyPlanForTier(
  plan: BillingPlan | string,
): ShopifyBillingPlanName | null {
  if (plan === "pro") return BILLING_PLAN_BY_TIER.pro;
  return null;
}

function subscriptionPlan(
  amount: number,
): BillingConfigSubscriptionLineItemPlan {
  return {
    lineItems: [
      {
        amount,
        currencyCode: "USD" as const,
        interval: BillingInterval.Every30Days,
      },
    ],
  };
}

export function shopifyBillingConfig(): Record<
  ShopifyBillingPlanName,
  BillingConfigSubscriptionLineItemPlan
> {
  return {
    [SHOPIFY_BILLING_PLANS.STARTER]: subscriptionPlan(
      LEGACY_SHOPIFY_PLAN_PRICES.starter,
    ),
    [SHOPIFY_BILLING_PLANS.SCALE]: subscriptionPlan(
      LEGACY_SHOPIFY_PLAN_PRICES.scale,
    ),
    [SHOPIFY_BILLING_PLANS.PRO]: subscriptionPlan(PLAN_PRICES.pro),
  };
}

/**
 * Map any known Shopify subscription plan name (including legacy tiers) to
 * the current Pro entitlement.
 */
export function getTierForShopifyPlan(
  planName: string,
): Exclude<BillingPlan, "free"> | null {
  return (ALL_SHOPIFY_BILLING_PLANS as string[]).includes(planName)
    ? "pro"
    : null;
}
