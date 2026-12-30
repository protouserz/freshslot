import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { cleanupShopData } from "../models/schedule.server";
import {
  authenticateWebhookRequest,
  headers,
  loader,
  webhookOk,
} from "../utils/webhooks.server";

export { headers, loader };

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticateWebhookRequest(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  const shopDomain =
    typeof payload === "object" &&
    payload !== null &&
    "shop_domain" in payload &&
    typeof payload.shop_domain === "string"
      ? payload.shop_domain
      : shop;

  if (topic === "shop/redact") {
    await cleanupShopData(shopDomain);
    await db.session.deleteMany({ where: { shop: shopDomain } });
  }

  // customers/data_request and customers/redact: FreshSlot stores only
  // delivery metadata on scheduled orders and no customer contact details
  // beyond an order display name, which is removed on uninstall/redact.
  return webhookOk();
};
