import type { BillingPlan } from "../billing.plans";

export type SubscriptionPayload = {
  name?: string;
  status?: string;
  app_subscription?: {
    name?: string;
    status?: string;
    admin_graphql_api_id?: string;
  };
};

/**
 * FreshSlot has one paid tier (Pro), so any ACTIVE/ACCEPTED subscription
 * grants Pro — including legacy tier names and Shopify App Pricing names.
 * Unknown/transient statuses (PENDING) leave the stored plan untouched.
 */
export function resolvePlanFromSubscriptionWebhook(
  payload: SubscriptionPayload,
): BillingPlan | null {
  const subscription = payload.app_subscription ?? payload;
  const status = (subscription.status || "").toUpperCase();

  if (status === "ACTIVE" || status === "ACCEPTED") {
    return "pro";
  }

  if (
    status === "CANCELLED" ||
    status === "CANCELED" ||
    status === "DECLINED" ||
    status === "EXPIRED" ||
    status === "FROZEN"
  ) {
    return "free";
  }

  return null;
}
