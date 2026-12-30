import type { ActionFunctionArgs } from "react-router";
import {
  clearPendingBillingPlan,
  setShopBillingPlan,
} from "../models/schedule.server";
import {
  resolvePlanFromSubscriptionWebhook,
  type SubscriptionPayload,
} from "../utils/subscription-webhook.server";
import {
  authenticateWebhookRequest,
  headers,
  loader,
  webhookOk,
} from "../utils/webhooks.server";

export { headers, loader };

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticateWebhookRequest(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  if (!payload || typeof payload !== "object") return webhookOk();

  const nextPlan = resolvePlanFromSubscriptionWebhook(
    payload as SubscriptionPayload,
  );
  if (!nextPlan) return webhookOk();

  try {
    await setShopBillingPlan(shop, nextPlan);
    await clearPendingBillingPlan(shop);
  } catch (error) {
    console.error(`Failed to update billing plan for ${shop}:`, error);
  }

  return webhookOk();
};
