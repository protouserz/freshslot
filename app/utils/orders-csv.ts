export type OrderCsvRow = {
  orderName: string;
  customerName: string;
  deliveryDate: string;
  deliverySlot: string | null;
  fulfillmentType: string;
  lineItemsSummary: string;
  totalPrice: string;
  currencyCode: string;
  status: string;
};

const HEADERS = [
  "Order",
  "Customer",
  "Delivery Date",
  "Time Slot",
  "Fulfillment",
  "Items",
  "Total",
  "Currency",
  "Status",
];

export function csvEscape(value: string | null | undefined): string {
  const raw = value ?? "";
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function ordersToCsv(rows: OrderCsvRow[]): string {
  const lines = [HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        csvEscape(row.orderName),
        csvEscape(row.customerName),
        csvEscape(row.deliveryDate),
        csvEscape(row.deliverySlot ?? ""),
        csvEscape(row.fulfillmentType),
        csvEscape(row.lineItemsSummary),
        csvEscape(row.totalPrice),
        csvEscape(row.currencyCode),
        csvEscape(row.status),
      ].join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
