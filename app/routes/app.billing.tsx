import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { Form, Link, redirect, useActionData, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import {
  billingReturnUrl,
  buildExitIframePath,
  createBillingConfirmationUrl,
  formatBillingError,
  resolveBillingTestMode,
} from "../billing-session.server";
import { getShopifyPlanForTier } from "../billing.shopify";
import {
  formatPlanPrice,
  PLAN_FEATURES,
  PLAN_LABELS,
  PLAN_ORDER_CAPS,
  type BillingPlan,
} from "../billing.plans";
import { getBillingSummary } from "../billing.server";
import {
  clearPendingBillingPlan,
  getShopSettings,
  getShopStats,
  resolveBillingPlan,
  resolvePendingBillingPlan,
  setPendingBillingPlan,
  setShopBillingPlan,
} from "../models/schedule.server";
import { themeEditorUrl } from "../components/AdminLink";
import styles from "../components/billing/billing.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, billing, admin } = await authenticate.admin(request);

  const [stats, settings, billingTestMode] = await Promise.all([
    getShopStats(session.shop),
    getShopSettings(session.shop),
    resolveBillingTestMode(admin),
  ]);

  const billingCheck = await billing.check();
  const activeSubscriptions = billingCheck.appSubscriptions.filter(
    (s) => s.status === "ACTIVE",
  );
  const activeSubscriptionNames = activeSubscriptions.map((s) => s.name);
  const currentPlan = resolveBillingPlan(
    settings.billingPlan,
    activeSubscriptionNames,
  );

  if (currentPlan !== settings.billingPlan) {
    await setShopBillingPlan(session.shop, currentPlan);
  }
  if (currentPlan === "pro" && settings.pendingBillingPlan) {
    await clearPendingBillingPlan(session.shop);
  }

  const billingSummary = getBillingSummary(currentPlan, stats.monthOrders);
  const pendingPlan = resolvePendingBillingPlan(settings.pendingBillingPlan);

  return {
    billing: billingSummary,
    activeSubscriptions: activeSubscriptions.map((sub) => ({
      id: sub.id,
      name: sub.name,
    })),
    billingTestMode,
    pendingPlan,
    scheduleCount: stats.totalSchedules,
    activeSchedules: stats.activeSchedules,
    themeEditorUrl: themeEditorUrl(session.shop),
  };
};

async function cancelActiveSubscriptions(
  billing: Awaited<ReturnType<typeof authenticate.admin>>["billing"],
  isTest: boolean,
) {
  const billingCheck = await billing.check();
  for (const subscription of billingCheck.appSubscriptions) {
    if (subscription.status !== "ACTIVE") continue;
    await billing.cancel({
      subscriptionId: subscription.id,
      isTest,
      prorate: true,
    });
  }
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session, admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "");
  const returnUrl = billingReturnUrl(request);
  const isTest = await resolveBillingTestMode(admin);

  if (intent === "cancel" || intent === "downgrade") {
    try {
      await cancelActiveSubscriptions(billing, isTest);
      await setShopBillingPlan(session.shop, "free");
      await clearPendingBillingPlan(session.shop);
      return redirect("/app/billing");
    } catch (error) {
      return { error: formatBillingError(error) };
    }
  }

  if (intent === "subscribe") {
    const plan = String(formData.get("plan") ?? "pro");
    if (plan === "free") {
      try {
        await cancelActiveSubscriptions(billing, isTest);
        await setShopBillingPlan(session.shop, "free");
        await clearPendingBillingPlan(session.shop);
        return redirect("/app/billing");
      } catch (error) {
        return { error: formatBillingError(error) };
      }
    }

    const shopifyPlan = getShopifyPlanForTier(plan as BillingPlan);
    if (!shopifyPlan) {
      return { error: "Invalid billing plan selected." };
    }

    try {
      const billingCheck = await billing.check();
      const alreadyActive = billingCheck.appSubscriptions.some(
        (s) => s.status === "ACTIVE",
      );
      if (alreadyActive) {
        await setShopBillingPlan(session.shop, "pro");
        return redirect("/app/billing");
      }

      const confirmationUrl = await createBillingConfirmationUrl(
        admin,
        shopifyPlan,
        returnUrl,
        isTest,
      );
      await setPendingBillingPlan(session.shop, "pro");
      // Exit the admin iframe via a handoff page so Shopify's approval page
      // opens at the top level (Built for Shopify requirement 6.3.1).
      return redirect(buildExitIframePath(request, session.shop, confirmationUrl));
    } catch (error) {
      return { error: formatBillingError(error) };
    }
  }

  if (intent === "clear-pending") {
    await clearPendingBillingPlan(session.shop);
    return redirect("/app/billing");
  }

  return { error: "Invalid billing action." };
};

function PlanCard({
  plan,
  currentPlan,
  hasActiveSubscription,
}: {
  plan: BillingPlan;
  currentPlan: BillingPlan;
  hasActiveSubscription: boolean;
}) {
  const isCurrent = plan === currentPlan;
  const isPro = plan === "pro";

  return (
    <div
      className={
        isCurrent
          ? styles.planCardCurrent
          : isPro
            ? styles.planCardPro
            : styles.planCard
      }
    >
      <div className={styles.planHeader}>
        <h2 className={styles.planName}>{PLAN_LABELS[plan]}</h2>
        {isCurrent ? <span className={styles.planBadge}>Current plan</span> : null}
      </div>
      <div className={styles.planPriceRow}>
        <span className={styles.planPrice}>{formatPlanPrice(plan)}</span>
        <span className={styles.planPricePeriod}>
          {plan === "free" ? "forever" : "/ month"}
        </span>
      </div>
      <p className={styles.planSummary}>{PLAN_ORDER_CAPS[plan]}</p>
      <ul className={styles.featureList}>
        {PLAN_FEATURES[plan].map((feature) => (
          <li key={feature} className={styles.featureItem}>
            <span className={styles.featureCheck} aria-hidden="true">
              ✓
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className={styles.planActions}>
        {!isCurrent && isPro ? (
          <Form method="post" className={styles.planForm}>
            <input type="hidden" name="intent" value="subscribe" />
            <input type="hidden" name="plan" value="pro" />
            <s-button type="submit" variant="primary">
              Upgrade to Pro — {formatPlanPrice("pro")}/mo
            </s-button>
          </Form>
        ) : null}

        {!isCurrent && plan === "free" ? (
          <Form method="post" className={styles.planForm}>
            <input type="hidden" name="intent" value="subscribe" />
            <input type="hidden" name="plan" value="free" />
            <s-button type="submit" variant="secondary">
              Switch to Free
            </s-button>
          </Form>
        ) : null}

        {isCurrent && isPro && hasActiveSubscription ? (
          <Form method="post" className={styles.planForm}>
            <input type="hidden" name="intent" value="cancel" />
            <s-button type="submit" variant="secondary">
              Cancel subscription
            </s-button>
          </Form>
        ) : null}

        {isPro ? (
          <p className={styles.planMicro}>
            Billed monthly through Shopify. Cancel anytime from this page or
            Shopify admin. 7-day free trial not included.
          </p>
        ) : (
          <p className={styles.planMicro}>
            No credit card required. Includes one active schedule and core
            capacity controls.
          </p>
        )}
      </div>
    </div>
  );
}

export default function BillingPage() {
  const actionData = useActionData<typeof action>();
  const {
    billing,
    activeSubscriptions,
    billingTestMode,
    pendingPlan,
    scheduleCount,
    activeSchedules,
    themeEditorUrl: editorUrl,
  } = useLoaderData<typeof loader>();

  return (
    <s-page>
      <div className={styles.page}>
        <header className={styles.header}>
          <h1 className={styles.title}>Billing &amp; plans</h1>
          <p className={styles.subtitle}>
            Start free, then upgrade when you need unlimited schedules, product
            targeting, full order history, and CSV prep exports.
          </p>
        </header>

        {actionData?.error ? (
          <div className={styles.errorBanner} role="alert">
            {actionData.error}
          </div>
        ) : null}

        {pendingPlan === "pro" && billing.plan !== "pro" ? (
          <div className={styles.noticeBanner}>
            Your Pro subscription approval is pending in Shopify. Approve the
            charge to activate Pro features.{" "}
            <Form method="post" style={{ display: "inline" }}>
              <input type="hidden" name="intent" value="clear-pending" />
              <button
                type="submit"
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  font: "inherit",
                  color: "#0d7a5f",
                  fontWeight: 650,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Dismiss
              </button>
            </Form>
          </div>
        ) : null}

        {billingTestMode ? (
          <div className={styles.infoBanner}>
            Test billing mode is enabled for this store — charges are simulated
            and no real money moves.
          </div>
        ) : null}

        <div className={styles.usageGrid}>
          <div className={styles.usageCard}>
            <p className={styles.usageLabel}>Current plan</p>
            <p className={styles.usageValue}>{billing.planLabel}</p>
            <p className={styles.usageHint}>
              {billing.monthlyPrice > 0
                ? `$${billing.monthlyPrice.toFixed(2)}/month through Shopify`
                : "Free forever"}
            </p>
          </div>
          <div className={styles.usageCard}>
            <p className={styles.usageLabel}>Schedules</p>
            <p className={styles.usageValue}>{scheduleCount}</p>
            <p className={styles.usageHint}>
              {activeSchedules} active · {billing.scheduleLimit === Infinity
                ? "unlimited"
                : `${billing.scheduleLimit} allowed`}
            </p>
          </div>
          <div className={styles.usageCard}>
            <p className={styles.usageLabel}>Orders this month</p>
            <p className={styles.usageValue}>{billing.ordersScheduled}</p>
            <p className={styles.usageHint}>{billing.orderCapLabel}</p>
          </div>
        </div>

        <div className={styles.planGrid}>
          {(["free", "pro"] as BillingPlan[]).map((plan) => (
            <PlanCard
              key={plan}
              plan={plan}
              currentPlan={billing.plan}
              hasActiveSubscription={activeSubscriptions.length > 0}
            />
          ))}
        </div>

        {activeSubscriptions.length > 0 ? (
          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>Active Shopify subscription</h2>
            {activeSubscriptions.map((sub) => (
              <p key={sub.id} className={styles.sectionText}>
                {sub.name} · billing synced automatically through Shopify
                webhooks.
              </p>
            ))}
          </div>
        ) : null}

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Manage &amp; uninstall</h2>
          <p className={styles.sectionText}>
            Uninstalling FreshSlot removes all schedules and delivery data, and
            you should remove the app block from your{" "}
            <a
              className={styles.inlineLink}
              href={editorUrl}
              target="_top"
            >
              theme editor
            </a>
            . Questions about billing or plans?{" "}
            <Link className={styles.inlineLink} to="/app/support">
              Contact support
            </Link>
            .
          </p>
        </div>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
