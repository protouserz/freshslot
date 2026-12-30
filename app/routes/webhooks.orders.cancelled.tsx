import type { ActionFunctionArgs } from "react-router";
import { cancelOrderByShopifyId } from "../models/schedule.server";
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

  if (topic !== "orders/cancelled" || !payload || typeof payload !== "object") {
    return webhookOk();
  }

  const order = payload as { id?: number };
  if (!order.id) return webhookOk();

  try {
    await cancelOrderByShopifyId(shop, `gid://shopify/Order/${order.id}`);
  } catch (error) {
    console.error(`Failed to cancel scheduled order for ${shop}:`, error);
  }

  return webhookOk();
};
