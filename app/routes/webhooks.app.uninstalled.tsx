import type { ActionFunctionArgs } from "react-router";
import { cleanupShopData } from "../models/schedule.server";
import db from "../db.server";
import {
  authenticateWebhookRequest,
  headers,
  loader,
  webhookOk,
} from "../utils/webhooks.server";

export { headers, loader };

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticateWebhookRequest(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  await cleanupShopData(shop);

  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }

  return webhookOk();
};
