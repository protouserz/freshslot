import { isValidDeliveryDate } from "./validation.server";

const DELIVERY_DATE_KEY = "Delivery date";
const DELIVERY_SLOT_KEY = "Delivery time";
const SCHEDULE_ID_KEY = "FreshSlot schedule";
const FULFILLMENT_KEY = "Delivery method";

export type OrderPayload = {
  id?: number;
  name?: string | null;
  order_number?: number | null;
  total_price?: string | null;
  current_total_price?: string | null;
  currency?: string | null;
  presentment_currency?: string | null;
  note_attributes?: Array<{ name?: string; value?: string }>;
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
  } | null;
  shipping_address?: { name?: string | null } | null;
  line_items?: Array<{
    title?: string | null;
    quantity?: number | null;
    properties?: Array<{ name?: string; value?: string }>;
  }>;
};

export function extractScheduledOrderData(order: OrderPayload) {
  if (!order.id) return null;

  let deliveryDate: string | undefined;
  let deliverySlot: string | null = null;
  let scheduleId: string | undefined;
  let fulfillmentRaw: string | undefined;

  for (const item of order.line_items ?? []) {
    for (const prop of item.properties ?? []) {
      if (!prop.name || !prop.value) continue;
      if (prop.name === DELIVERY_DATE_KEY) deliveryDate = prop.value;
      if (prop.name === DELIVERY_SLOT_KEY) deliverySlot = prop.value;
      if (prop.name === SCHEDULE_ID_KEY) scheduleId = prop.value;
      if (prop.name === FULFILLMENT_KEY) fulfillmentRaw = prop.value;
    }
  }

  const attrMap = new Map(
    (order.note_attributes ?? [])
      .filter((a) => a.name && a.value)
      .map((a) => [a.name as string, a.value as string]),
  );
  deliveryDate ||= attrMap.get(DELIVERY_DATE_KEY);
  deliverySlot ||= attrMap.get(DELIVERY_SLOT_KEY) ?? null;
  scheduleId ||= attrMap.get(SCHEDULE_ID_KEY);
  fulfillmentRaw ||= attrMap.get(FULFILLMENT_KEY);

  if (!deliveryDate || !scheduleId || !isValidDeliveryDate(deliveryDate)) {
    return null;
  }
  if (!/^[\w-]+$/.test(scheduleId)) return null;
  if (
    deliverySlot &&
    (deliverySlot.length > 32 || !/^[\d:–-]+$/.test(deliverySlot))
  ) {
    deliverySlot = null;
  }

  const customerName =
    [order.customer?.first_name, order.customer?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    order.shipping_address?.name?.trim() ||
    "Guest";

  const lineItemsSummary = (order.line_items ?? [])
    .map((item) => {
      const title = item.title?.trim() || "Item";
      const quantity = Number(item.quantity) || 1;
      return `${title} ×${quantity}`;
    })
    .join(", ")
    .slice(0, 400);

  return {
    orderId: `gid://shopify/Order/${order.id}`,
    scheduleId,
    deliveryDate,
    deliverySlot,
    orderName:
      order.name?.trim() ||
      (order.order_number ? `#${order.order_number}` : `#${order.id}`),
    customerName: customerName.slice(0, 120),
    totalPrice: order.total_price ?? order.current_total_price ?? "",
    currencyCode: order.currency ?? order.presentment_currency ?? "",
    lineItemsSummary,
    fulfillmentType: fulfillmentRaw?.toLowerCase().includes("pickup")
      ? ("pickup" as const)
      : fulfillmentRaw?.toLowerCase().includes("ship")
        ? ("shipping" as const)
        : ("delivery" as const),
  };
}
