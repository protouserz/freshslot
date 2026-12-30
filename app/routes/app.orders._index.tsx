import type {
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { Form, Link, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { isProPlan } from "../billing.plans";
import {
  getOrdersInRange,
  getShopSettings,
  listScheduledOrders,
  resolveBillingPlan,
} from "../models/schedule.server";
import { pad2, todayIsoInTimezone } from "../utils/time";
import { shortFulfillmentLabel } from "../utils/fulfillment";
import {
  buildMonthMeta,
  normalizeMonth,
} from "../utils/calendar";
import { isValidDeliveryDate } from "../utils/validation.server";
import type { ScheduleView } from "../types/schedule";
import styles from "../components/orders/orders.module.css";

type OrderView = ScheduleView | "calendar";

const VIEWS: { value: OrderView; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "calendar", label: "Calendar" },
  { value: "all", label: "All" },
  { value: "cancelled", label: "Cancelled" },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseView(raw: string | null): OrderView {
  if (
    raw === "today" ||
    raw === "upcoming" ||
    raw === "cancelled" ||
    raw === "calendar"
  ) {
    return raw;
  }
  return "all";
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, billing } = await authenticate.admin(request);
  const url = new URL(request.url);
  const rawView = url.searchParams.get("view");
  const rawQuery = (url.searchParams.get("q") ?? "").trim();

  const settings = await getShopSettings(session.shop);
  const billingCheck = await billing.check();
  const activeNames = billingCheck.appSubscriptions
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const plan = resolveBillingPlan(settings.billingPlan, activeNames);
  const isPro = isProPlan(plan);
  const today = todayIsoInTimezone(new Date(), "UTC");

  let view = parseView(rawView);
  if (!isPro && view === "cancelled") view = "all";
  const query = isPro ? rawQuery : "";

  if (view === "calendar") {
    const month = normalizeMonth(url.searchParams.get("month"), today);
    const meta = buildMonthMeta(month);
    const monthOrders = await getOrdersInRange(
      session.shop,
      meta.startIso,
      meta.endIso,
    );
    const counts: Record<string, number> = {};
    for (const order of monthOrders) {
      counts[order.deliveryDate] = (counts[order.deliveryDate] ?? 0) + 1;
    }
    const rawDate = url.searchParams.get("date");
    const selectedDate =
      rawDate && isValidDeliveryDate(rawDate) && rawDate.startsWith(month)
        ? rawDate
        : "";
    const orders = selectedDate
      ? monthOrders.filter((order) => order.deliveryDate === selectedDate)
      : monthOrders;

    return {
      orders,
      view,
      query: rawQuery,
      isPro,
      plan,
      today,
      calendar: {
        ...meta,
        counts,
        selectedDate,
        monthTotal: monthOrders.length,
      },
    };
  }

  const orders = await listScheduledOrders(session.shop, {
    view: view as ScheduleView,
    query: query || undefined,
    limit: isPro ? 500 : 100,
  });

  return {
    orders,
    view,
    query: rawQuery,
    isPro,
    plan,
    today,
    calendar: null,
  };
};

export default function OrdersPage() {
  const { orders, view, query, isPro, plan, today, calendar } =
    useLoaderData<typeof loader>();

  const activeCount = orders.filter((order) => order.status !== "cancelled").length;
  const availableViews = isPro
    ? VIEWS
    : VIEWS.filter((item) => item.value !== "cancelled");
  const isCalendar = view === "calendar" && calendar;

  return (
    <s-page>
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Scheduled orders</h1>
            <p className={styles.subtitle}>
              Track delivery, pickup, and shipping orders by day, prep list,
              and time slot. Data comes from order webhooks using the
              FreshSlot widget.
            </p>
          </div>
          <div className={styles.headerActions}>
            {isPro ? (
              <s-button
                href={`/app/orders/export?view=${
                  view === "calendar" ? "all" : view
                }${query ? `&q=${encodeURIComponent(query)}` : ""}`}
              >
                Export CSV
              </s-button>
            ) : (
              <s-button href="/app/billing" variant="secondary">
                Upgrade to export CSV
              </s-button>
            )}
            <s-button href="/app/schedules" variant="tertiary">
              Schedules
            </s-button>
          </div>
        </header>

        <div className={styles.toolbar}>
          <nav className={styles.tabs} aria-label="Order views">
            {availableViews.map((item) => (
              <Link
                key={item.value}
                to={`/app/orders?view=${item.value}${
                  query && isPro ? `&q=${encodeURIComponent(query)}` : ""
                }`}
                className={view === item.value ? styles.tabActive : styles.tab}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {!isCalendar ? (
            <Form method="get" className={styles.searchForm}>
              <input type="hidden" name="view" value={view} />
              <input
                type="search"
                name="q"
                className={styles.searchInput}
                defaultValue={query}
                placeholder={
                  isPro
                    ? "Search order, customer, slot, or item…"
                    : "Search is available on Pro"
                }
                disabled={!isPro}
                aria-label="Search scheduled orders"
              />
              <button
                type="submit"
                className={styles.searchButton}
                disabled={!isPro}
              >
                Search
              </button>
              {query && isPro ? (
                <Link className={styles.tab} to={`/app/orders?view=${view}`}>
                  Clear
                </Link>
              ) : null}
            </Form>
          ) : null}

          {!isPro ? (
            <p className={styles.upgradeNote}>
              Free plan shows your latest {orders.length >= 100 ? "100 " : ""}
              scheduled orders.{" "}
              <Link to="/app/billing">
                Upgrade to {plan === "free" ? "Pro" : plan}
              </Link>{" "}
              for full history with search, cancelled orders, and CSV export.
            </p>
          ) : null}
        </div>

        {isCalendar ? (
          <div className={styles.panel}>
            <div className={styles.calendarHeader}>
              <Link
                className={styles.calendarNav}
                to={`/app/orders?view=calendar&month=${calendar.prevMonth}`}
              >
                ← {calendar.prevMonth}
              </Link>
              <h2 className={styles.panelTitle}>{calendar.label}</h2>
              <Link
                className={styles.calendarNav}
                to={`/app/orders?view=calendar&month=${calendar.nextMonth}`}
              >
                {calendar.nextMonth} →
              </Link>
            </div>

            <div className={styles.calendarWeekdays}>
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className={styles.calendarGrid}>
              {Array.from({ length: calendar.firstWeekday }).map((_, index) => (
                <span
                  key={`empty-${index}`}
                  className={styles.calendarEmpty}
                />
              ))}
              {Array.from({ length: calendar.daysInMonth }).map((_, index) => {
                const day = index + 1;
                const dateIso = `${calendar.month}-${pad2(day)}`;
                const count = calendar.counts[dateIso] ?? 0;
                const selected = calendar.selectedDate === dateIso;
                const isToday = dateIso === today;
                const cellClass = [
                  styles.calendarDay,
                  count > 0 ? styles.calendarDayBooked : "",
                  selected ? styles.calendarDaySelected : "",
                  isToday ? styles.calendarDayToday : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <Link
                    key={dateIso}
                    to={`/app/orders?view=calendar&month=${calendar.month}&date=${dateIso}`}
                    className={cellClass}
                    aria-label={`${dateIso}, ${count} scheduled orders`}
                  >
                    <span className={styles.calendarDayNum}>{day}</span>
                    {count > 0 ? (
                      <span className={styles.calendarCount}>{count}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>

            <div className={styles.summaryRow}>
              <p className={styles.summaryText}>
                <strong>{calendar.monthTotal}</strong>{" "}
                {calendar.monthTotal === 1 ? "order" : "orders"} in{" "}
                {calendar.label}
                {calendar.selectedDate
                  ? ` · showing ${calendar.selectedDate}`
                  : " · click a date with a badge to filter"}
              </p>
              {calendar.selectedDate ? (
                <Link
                  className={styles.tab}
                  to={`/app/orders?view=calendar&month=${calendar.month}`}
                >
                  Show full month
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        {!isCalendar ? (
          <div className={styles.panel}>
            <div className={styles.summaryRow}>
              <p className={styles.summaryText}>
                <strong>{activeCount}</strong>{" "}
                {activeCount === 1 ? "order" : "orders"}
                {view === "today"
                  ? " scheduled for today"
                  : view === "upcoming"
                    ? " upcoming"
                    : view === "cancelled"
                      ? " cancelled"
                      : " matching this view"}
                {query && isPro ? ` for “${query}”` : ""}
              </p>
              {view === "today" ? (
                <p className={styles.summaryText}>
                  Tip: use your browser&apos;s print dialog to print today&apos;s
                  prep list.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className={styles.panel}>
          {orders.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>
                {isCalendar
                  ? calendar.selectedDate
                    ? "No orders on this date"
                    : "No scheduled orders this month"
                  : "No scheduled orders yet"}
              </p>
              <p>
                Orders appear here when customers add a date and time with the
                FreshSlot storefront widget.
              </p>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Time slot</th>
                    <th>Method</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className={
                        order.status === "cancelled"
                          ? styles.cancelledRow
                          : undefined
                      }
                    >
                      <td>
                        <a
                          className={styles.orderName}
                          href={`shopify://admin/orders/${order.orderId
                            .split("/")
                            .pop()}`}
                          target="_top"
                        >
                          {order.orderName || order.orderId}
                        </a>
                      </td>
                      <td>{order.customerName || "Guest"}</td>
                      <td>{order.deliveryDate}</td>
                      <td>
                        {order.deliverySlot ? (
                          <span className={styles.slotPill}>
                            {order.deliverySlot}
                          </span>
                        ) : (
                          <span className={styles.muted}>Any time</span>
                        )}
                      </td>
                      <td>{shortFulfillmentLabel(order.fulfillmentType)}</td>
                      <td className={styles.itemsCell}>
                        {order.lineItemsSummary || "—"}
                      </td>
                      <td>
                        {order.totalPrice
                          ? `${order.totalPrice}${
                              order.currencyCode
                                ? ` ${order.currencyCode}`
                                : ""
                            }`
                          : "—"}
                      </td>
                      <td>
                        <s-badge
                          tone={
                            order.status === "cancelled"
                              ? "critical"
                              : "success"
                          }
                        >
                          {order.status}
                        </s-badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
