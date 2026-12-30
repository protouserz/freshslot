export function fulfillmentLabel(type: string): string {
  if (type === "pickup") return "Store pickup";
  if (type === "shipping") return "Shipping";
  return "Local delivery";
}

export function shortFulfillmentLabel(type: string): string {
  if (type === "pickup") return "Pickup";
  if (type === "shipping") return "Shipping";
  return "Delivery";
}

export function isFulfillmentType(
  value: unknown,
): value is "delivery" | "pickup" | "shipping" {
  return value === "delivery" || value === "pickup" || value === "shipping";
}
