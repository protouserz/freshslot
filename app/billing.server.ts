import {
  PLAN_FEATURES,
  PLAN_LABELS,
  PLAN_ORDER_CAPS,
  PLAN_PRICES,
  PLAN_SCHEDULE_LIMITS,
  normalizeStoredPlan,
  type BillingPlan,
} from "./billing.plans";

export type { BillingPlan } from "./billing.plans";
export {
  LEGACY_SHOPIFY_PLAN_PRICES,
  PLAN_FEATURES,
  PLAN_LABELS,
  PLAN_ORDER,
  PLAN_ORDER_CAPS,
  PLAN_PRICES,
  PLAN_SCHEDULE_LIMITS,
  formatPlanPrice,
  isBillingPlan,
  isProPlan,
  normalizeStoredPlan,
  planScheduleLimit,
} from "./billing.plans";

export type BillingSummary = {
  plan: BillingPlan;
  planLabel: string;
  monthlyPrice: number;
  ordersScheduled: number;
  isPro: boolean;
  scheduleLimit: number;
  features: string[];
  orderCapLabel: string;
};

export function getBillingSummary(
  plan: BillingPlan,
  ordersScheduled: number,
): BillingSummary {
  const normalized = normalizeStoredPlan(plan);
  return {
    plan: normalized,
    planLabel: PLAN_LABELS[normalized],
    monthlyPrice: PLAN_PRICES[normalized],
    ordersScheduled,
    isPro: normalized === "pro",
    scheduleLimit: PLAN_SCHEDULE_LIMITS[normalized],
    features: PLAN_FEATURES[normalized],
    orderCapLabel: PLAN_ORDER_CAPS[normalized],
  };
}
