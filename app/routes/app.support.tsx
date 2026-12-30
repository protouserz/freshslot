import type { HeadersFunction } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import styles from "../components/dashboard/dashboard.module.css";

export const loader = async () => ({
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || "support@freshslot.app",
});

const FAQS = [
  {
    q: "How does the storefront widget know which dates are available?",
    a: "The widget calls the app proxy at /apps/freshslot/slots. FreshSlot evaluates your active schedule, timezone, cutoffs, prep lead time, blackout dates, date overrides, daily capacity, per-slot capacity, and existing scheduled orders.",
  },
  {
    q: "Why don't I see same-day slots?",
    a: "Check that same-day orders are enabled, the store-local time is before today's cutoff (including weekday cutoff overrides), the prep lead time has elapsed, and the day still has capacity.",
  },
  {
    q: "How are delivery dates attached to orders?",
    a: "The widget writes Delivery date, Delivery time, Delivery method, and FreshSlot schedule as cart attributes and line item properties. When the order is created, FreshSlot's webhook records it and reserves capacity.",
  },
  {
    q: "How do product and collection targeting work?",
    a: "On the Pro plan, a schedule can target specific products or collections. Product targeting wins over collection targeting, which wins over an all-products schedule. Per-product prep overrides let fragile or made-to-order items need extra lead time.",
  },
  {
    q: "Can customers choose delivery or store pickup?",
    a: "Yes. Each schedule has a fulfillment type (Local delivery or Store pickup) and an optional location label. Create separate schedules per mode and the widget shows matching options.",
  },
  {
    q: "How do I cancel or change my plan?",
    a: "Open Billing in the app navigation. Upgrades open Shopify's approval page at the top level; cancelling stops future charges immediately and returns the store to Free.",
  },
];

export default function AppSupport() {
  const { supportEmail } = useLoaderData<typeof loader>();
  return (
    <s-page>
      <div className={styles.dashboard}>
        <header className={styles.header}>
          <div>
            <span className={styles.brandBadge}>🌿 FreshSlot support</span>
            <h1 className={styles.headerTitle}>Help &amp; setup guide</h1>
            <p className={styles.headerSubtitle}>
              Quick answers for schedules, cutoffs, capacity, and the theme
              widget.
            </p>
          </div>
          <div className={styles.headerActions}>
            <s-button href="/app/schedules/new">Create schedule</s-button>
            <s-button href="/app/schedules" variant="secondary">
              View schedules
            </s-button>
          </div>
        </header>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Contact support</h2>
          <p className={styles.healthCheckMessage}>
            Email{" "}
            <a href={`mailto:${supportEmail}`} className={styles.panelLink}>
              {supportEmail}
            </a>{" "}
            and include your store domain plus a description of the schedule
            or widget issue. We typically reply within one business day.
          </p>
        </div>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {FAQS.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary className={styles.faqSummary}>{item.q}</summary>
                <p className={styles.faqAnswer}>{item.a}</p>
              </details>
            ))}
          </div>
        </div>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Storefront quick start</h2>
          <ol className={styles.quickStartList}>
            <li>Create a schedule and set its status to Active.</li>
            <li>
              Open Online Store → Themes → Customize and add the FreshSlot
              delivery picker app block to a product or cart template.
            </li>
            <li>
              Customize the heading, fulfillment mode, colors, and layout in
              the block settings and save the theme.
            </li>
            <li>
              Place a test order and confirm it appears under Orders with the
              right date, slot, and fulfillment method.
            </li>
          </ol>
        </div>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
