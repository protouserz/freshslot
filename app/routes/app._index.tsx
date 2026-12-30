import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { Form, Link, useActionData, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getBillingSummary } from "../billing.server";
import styles from "../components/dashboard/dashboard.module.css";
import {
  ensureShopSettings,
  getShopSettings,
  getShopStats,
  getUpcomingCapacity,
  listSchedules,
  resolveBillingPlan,
  resumeShopOrders,
  setShopBillingPlan,
  setShopDismissedSetup,
  setShopPause,
} from "../models/schedule.server";
import { getShopHealth } from "../models/health.server";
import { fetchPreviewProduct } from "../models/shopify-resources.server";
import { addDaysToIso, todayIsoInTimezone } from "../utils/time";
import { isValidPauseDate, isShopPaused } from "../utils/shop-pause";
import { AdminDeepLinkButton } from "../components/AdminLink";
import { SetupGuide } from "../components/dashboard/SetupGuide";
import { ThemeWidgetStatus } from "../components/dashboard/ThemeWidgetStatus";
import { shortFulfillmentLabel } from "../utils/fulfillment";

function storeThemeEditorUrl(shop: string) {
  const handle = shop.replace(/\.myshopify\.com$/i, "");
  return `https://admin.shopify.com/store/${handle}/themes/current/editor?context=apps`;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin, billing } = await authenticate.admin(request);
  const shop = session.shop;

  await ensureShopSettings(shop);

  const [stats, schedules, health, settings, capacity] = await Promise.all([
    getShopStats(shop),
    listSchedules(shop),
    getShopHealth(shop),
    getShopSettings(shop),
    getUpcomingCapacity(shop, 7),
  ]);

  const billingCheck = await billing.check();
  const activeSubscriptionNames = billingCheck.appSubscriptions
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const currentPlan = resolveBillingPlan(
    settings.billingPlan,
    activeSubscriptionNames,
  );

  if (currentPlan !== settings.billingPlan) {
    await setShopBillingPlan(shop, currentPlan);
  }

  const primaryProductId =
    schedules.find((schedule) => schedule.productIds.length > 0)?.productIds[0] ??
    null;
  const previewProduct = await fetchPreviewProduct(admin, primaryProductId);
  const billingSummary = getBillingSummary(currentPlan, stats.monthOrders);
  const todayIso = todayIsoInTimezone(new Date(), schedules[0]?.timezone ?? "UTC");

  return {
    shop,
    apiKey: process.env.SHOPIFY_API_KEY || "",
    themeEditorUrl: storeThemeEditorUrl(shop),
    showSetupGuide: !settings.dismissedSetup,
    stats,
    schedules,
    health,
    capacity,
    billing: billingSummary,
    previewProduct,
    pause: {
      isPaused: isShopPaused(settings, todayIso),
      until: settings.pauseOrdersUntil,
      message: settings.pauseMessage,
      today: todayIso,
      suggestedUntil: addDaysToIso(todayIso, 7),
    },
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "dismiss-setup") {
    await setShopDismissedSetup(session.shop, true);
    return { ok: true };
  }

  if (intent === "pause-orders") {
    const until = String(formData.get("pauseUntil") ?? "").trim();
    if (!isValidPauseDate(until)) {
      return { ok: false, error: "Choose a valid date to pause orders until." };
    }
    const messageRaw = String(formData.get("pauseMessage") ?? "").trim();
    if (messageRaw.length > 160) {
      return { ok: false, error: "Pause message must be 160 characters or fewer." };
    }
    await setShopPause(session.shop, until, messageRaw);
    return { ok: true };
  }

  if (intent === "resume-orders") {
    await resumeShopOrders(session.shop);
    return { ok: true };
  }

  return { ok: false };
};

function capacityFillClass(booked: number, capacity: number) {
  if (capacity <= 0) return styles.capacityFill;
  const ratio = booked / capacity;
  if (ratio >= 1) return styles.capacityFillFull;
  if (ratio >= 0.75) return styles.capacityFillWarning;
  return styles.capacityFill;
}

export default function Dashboard() {
  const {
    shop,
    apiKey,
    themeEditorUrl,
    showSetupGuide,
    stats,
    schedules,
    health,
    capacity,
    billing,
    previewProduct,
    pause,
  } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  const hasActiveSchedule = stats.activeSchedules > 0;

  return (
    <s-page>
      <s-button slot="primary-action" href="/app/schedules/new">
        Create schedule
      </s-button>

      <div className={styles.dashboard}>
        <header className={styles.header}>
          <div>
            <span className={styles.brandBadge}>🌿 FreshSlot</span>
            <h1 className={styles.headerTitle}>Delivery dashboard</h1>
            <p className={styles.headerSubtitle}>
              Cutoff times, daily capacity, and delivery slots for perishable
              orders
            </p>
          </div>
          <div className={styles.headerActions}>
            <s-button href="/app/orders" variant="secondary">
              View orders
            </s-button>
            <s-button href="/app/schedules" variant="tertiary">
              Schedules
            </s-button>
          </div>
        </header>

        {pause.isPaused ? (
          <div className={styles.pauseBanner} role="status">
            <div>
              <p className={styles.pauseBannerTitle}>
                Orders paused through {pause.until}
              </p>
              <p className={styles.pauseBannerText}>
                {pause.message ||
                  "New delivery and pickup orders are paused on your storefront."}
              </p>
            </div>
            <Form method="post">
              <input type="hidden" name="intent" value="resume-orders" />
              <s-button type="submit" variant="primary">
                Resume orders
              </s-button>
            </Form>
          </div>
        ) : null}

        {showSetupGuide ? (
          <SetupGuide
            hasSchedules={stats.totalSchedules > 0}
            hasActiveSchedule={hasActiveSchedule}
            themeEditorUrl={themeEditorUrl}
            storefrontProduct={previewProduct}
          />
        ) : null}

        <div className={styles.metricsGrid}>
          <div className={styles.metricCard}>
            <p className={styles.metricLabel}>Active schedules</p>
            <p className={styles.metricValue}>{stats.activeSchedules}</p>
            <p className={styles.metricHint}>
              {stats.totalSchedules} total configured
            </p>
          </div>
          <div className={styles.metricCard}>
            <p className={styles.metricLabel}>Today&apos;s deliveries</p>
            <p className={styles.metricValue}>{stats.todayOrders}</p>
            <p className={styles.metricHint}>Orders with a delivery date</p>
          </div>
          <div className={styles.metricCard}>
            <p className={styles.metricLabel}>This month</p>
            <p className={styles.metricValue}>{stats.monthOrders}</p>
            <p className={styles.metricHint}>Scheduled orders</p>
          </div>
          <div className={styles.metricCard}>
            <p className={styles.metricLabel}>System status</p>
            <p className={styles.metricValue}>
              {health.overall === "ok" ? "✓" : "!"}
            </p>
            <p className={styles.metricHint}>
              {health.overall === "ok" ? "All checks passed" : "Needs attention"}
            </p>
          </div>
        </div>

        <ThemeWidgetStatus
          shop={shop}
          apiKey={apiKey}
          themeEditorUrl={themeEditorUrl}
          previewProduct={previewProduct}
        />

        {capacity.some((d) => d.capacity > 0) ? (
          <div className={styles.panel}>
            <div className={styles.panelHeaderRow}>
              <div>
                <h2 className={styles.panelTitle}>7-day capacity</h2>
                <p className={styles.healthCheckMessage}>
                  Booked orders vs. daily cap for your primary active schedule
                </p>
              </div>
              <s-button href="/app/orders?view=upcoming" variant="tertiary">
                Upcoming orders
              </s-button>
            </div>
            <div className={styles.capacityGrid}>
              {capacity.map((day) => {
                const pct =
                  day.capacity > 0
                    ? Math.min(100, (day.booked / day.capacity) * 100)
                    : 0;
                const shortDate = day.date.slice(5);
                return (
                  <div key={day.date} className={styles.capacityDay}>
                    <p className={styles.capacityDayLabel}>{shortDate}</p>
                    <div className={styles.capacityBar}>
                      <div
                        className={capacityFillClass(day.booked, day.capacity)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className={styles.capacityCount}>
                      {day.isOpen
                        ? `${day.booked}/${day.capacity}`
                        : "Closed"}
                    </p>
                    {day.note ? (
                      <p className={styles.capacityNote}>{day.note}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Delivery schedules</h2>
          {schedules.length === 0 ? (
            <p className={styles.footerNote}>
              No schedules yet.{" "}
              <Link className={styles.panelLink} to="/app/schedules/new">
                Create one
              </Link>
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Fulfillment</th>
                    <th>Template</th>
                    <th>Status</th>
                    <th>Cutoff</th>
                    <th>Capacity</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.slice(0, 5).map((schedule) => (
                    <tr key={schedule.id}>
                      <td>
                        <Link
                          className={styles.tableLink}
                          to={`/app/schedules/${schedule.id}`}
                        >
                          {schedule.title}
                        </Link>
                      </td>
                      <td>
                        {shortFulfillmentLabel(schedule.fulfillmentType)}
                      </td>
                      <td>{schedule.templateType}</td>
                      <td>
                        <s-badge
                          tone={
                            schedule.status === "active" ? "success" : "warning"
                          }
                        >
                          {schedule.status}
                        </s-badge>
                      </td>
                      <td>{schedule.cutoffTime}</td>
                      <td>{schedule.dailyCapacity}/day</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeaderRow}>
            <div>
              <h2 className={styles.panelTitle}>Vacation &amp; pause mode</h2>
              <p className={styles.healthCheckMessage}>
                Stop taking new delivery, pickup, and shipping orders for a
                date range. The storefront widget shows your message and hides
                all slots until orders resume.
              </p>
            </div>
          </div>
          {pause.isPaused ? (
            <Form method="post" className={styles.pauseForm}>
              <input type="hidden" name="intent" value="resume-orders" />
              <s-button type="submit" variant="primary">
                Resume orders now
              </s-button>
            </Form>
          ) : (
            <Form method="post" className={styles.pauseForm}>
              <input type="hidden" name="intent" value="pause-orders" />
              <label className={styles.pauseField}>
                <span>Pause orders through</span>
                <input
                  type="date"
                  name="pauseUntil"
                  className={styles.pauseInput}
                  defaultValue={pause.suggestedUntil}
                  min={pause.today}
                  required
                />
              </label>
              <label className={styles.pauseFieldWide}>
                <span>Message shown to customers (optional)</span>
                <input
                  type="text"
                  name="pauseMessage"
                  className={styles.pauseInput}
                  maxLength={160}
                  placeholder="We're on a short break — back soon!"
                />
              </label>
              <s-button type="submit" variant="secondary">
                Pause orders
              </s-button>
            </Form>
          )}
          {actionData?.error ? (
            <p className={styles.formError} role="alert">
              {actionData.error}
            </p>
          ) : null}
        </div>

        {health.checks.some((c) => c.status !== "ok") ? (
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>System checks &amp; fixes</h2>
            <div className={styles.healthChecks}>
              {health.checks.map((check) => (
                <div key={check.id} className={styles.healthCheckRow}>
                  <div>
                    <p className={styles.healthCheckLabel}>{check.label}</p>
                    <p className={styles.healthCheckMessage}>{check.message}</p>
                  </div>
                  <div className={styles.healthCheckActions}>
                    <s-badge
                      tone={
                        check.status === "ok"
                          ? "success"
                          : check.status === "warning"
                            ? "warning"
                            : "critical"
                      }
                    >
                      {check.status}
                    </s-badge>
                    {check.fix?.href ? (
                      check.fix.href.startsWith("https://admin.shopify.com") ? (
                        <AdminDeepLinkButton
                          href={check.fix.href}
                          variant="secondary"
                        >
                          Fix
                        </AdminDeepLinkButton>
                      ) : (
                        <s-button href={check.fix.href} variant="secondary">
                          Fix
                        </s-button>
                      )
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <p className={styles.footerNote}>
          Current plan: <strong>{billing.planLabel}</strong>
          {billing.monthlyPrice > 0
            ? ` · $${billing.monthlyPrice.toFixed(2)}/mo`
            : " · Free tier"}
          {" · "}
          <Link className={styles.panelLink} to="/app/billing">
            Billing details
          </Link>
        </p>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
