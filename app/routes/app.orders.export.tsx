import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { isProPlan } from "../billing.plans";
import {
  getShopSettings,
  listScheduledOrders,
  resolveBillingPlan,
} from "../models/schedule.server";
import { ordersToCsv } from "../utils/orders-csv";
import type { ScheduleView } from "../types/schedule";

function parseView(raw: string | null): ScheduleView {
  if (raw === "today" || raw === "upcoming" || raw === "cancelled") return raw;
  return "all";
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, billing } = await authenticate.admin(request);
  const url = new URL(request.url);

  const settings = await getShopSettings(session.shop);
  const billingCheck = await billing.check();
  const activeNames = billingCheck.appSubscriptions
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const plan = resolveBillingPlan(settings.billingPlan, activeNames);

  if (!isProPlan(plan)) {
    return new Response(
      "CSV export is available on FreshSlot Pro. Upgrade in Billing to export scheduled orders.",
      {
        status: 403,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }

  const view = parseView(url.searchParams.get("view"));
  const query = (url.searchParams.get("q") ?? "").trim();
  const orders = await listScheduledOrders(session.shop, {
    view,
    query: query || undefined,
    limit: 1000,
  });

  const csv = ordersToCsv(
    orders.map((order) => ({
      orderName: order.orderName || order.orderId,
      customerName: order.customerName,
      deliveryDate: order.deliveryDate,
      deliverySlot: order.deliverySlot,
      fulfillmentType: order.fulfillmentType,
      lineItemsSummary: order.lineItemsSummary,
      totalPrice: order.totalPrice,
      currencyCode: order.currencyCode,
      status: order.status,
    })),
  );

  const handle = session.shop.replace(/\.myshopify\.com$/i, "");
  const filename = `freshslot-orders-${handle}-${view}.csv`;

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
};
