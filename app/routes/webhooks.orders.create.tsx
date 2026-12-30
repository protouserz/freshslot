import type { ActionFunctionArgs } from "react-router";
import { recordScheduledOrder } from "../models/schedule.server";
import {
  extractScheduledOrderData,
  type OrderPayload,
} from "../utils/order-webhook.server";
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

  if (topic !== "orders/create" || !payload || typeof payload !== "object") {
    return webhookOk();
  }

  const data = extractScheduledOrderData(payload as OrderPayload);
  if (!data) return webhookOk();

  try {
    await recordScheduledOrder({
      shop,
      scheduleId: data.scheduleId,
      orderId: data.orderId,
      deliveryDate: data.deliveryDate,
      deliverySlot: data.deliverySlot,
      orderName: data.orderName,
      customerName: data.customerName,
      totalPrice: data.totalPrice,
      currencyCode: data.currencyCode,
      lineItemsSummary: data.lineItemsSummary,
      fulfillmentType: data.fulfillmentType,
    });
  } catch (error) {
    console.error(`Failed to record scheduled order for ${shop}:`, error);
  }

  return webhookOk();
};
