export type BillingPlan = "free" | "pro";

export const PLAN_PRICES: Record<BillingPlan, number> = {
  free: 0,
  pro: 9.99,
};

export const LEGACY_SHOPIFY_PLAN_PRICES = {
  starter: 12.99,
  scale: 19.99,
} as const;

export const PLAN_LABELS: Record<BillingPlan, string> = {
  free: "Free",
  pro: "Pro",
};

export const PLAN_ORDER_CAPS: Record<BillingPlan, string> = {
  free: "1 active schedule · core scheduling features",
  pro: "Unlimited active schedules · product targeting & order export",
};

export const PLAN_FEATURES: Record<BillingPlan, string[]> = {
  free: [
    "1 active delivery or pickup schedule",
    "Same-day cutoffs, weekday cutoffs & prep lead time",
    "Daily capacity and per-slot capacity limits",
    "Blackout dates and date override hours",
    "Storefront delivery picker widget with live spots left",
    "7-day capacity dashboard and today's prep list",
    "Scheduled order tracking",
  ],
  pro: [
    "Everything in Free",
    "Unlimited active schedules",
    "Product & collection targeting",
    "Per-product prep time overrides",
    "Full scheduled-order history with search",
    "CSV export for order prep and reporting",
    "Priority email support",
  ],
};

export const PLAN_ORDER: BillingPlan[] = ["free", "pro"];

export const PLAN_SCHEDULE_LIMITS: Record<BillingPlan, number> = {
  free: 1,
  pro: Infinity,
};

export function formatPlanPrice(plan: BillingPlan): string {
  const price = PLAN_PRICES[plan];
  return price === 0 ? "$0" : `$${price.toFixed(2)}`;
}

export function isBillingPlan(value: string): value is BillingPlan {
  return value === "free" || value === "pro";
}

/**
 * Older FreshSlot databases stored starter/scale/pro tiers. Treat any paid
 * legacy tier as Pro so existing subscribers keep full access.
 */
export function normalizeStoredPlan(value: unknown): BillingPlan {
  if (value === "free") return "free";
  if (value === "starter" || value === "scale" || value === "pro") return "pro";
  return "free";
}

export function isProPlan(value: unknown): boolean {
  return normalizeStoredPlan(value) === "pro";
}

export function planScheduleLimit(plan: BillingPlan): number {
  return PLAN_SCHEDULE_LIMITS[normalizeStoredPlan(plan)];
}
