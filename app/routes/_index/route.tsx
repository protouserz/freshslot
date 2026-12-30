import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect, Form, useLoaderData } from "react-router";
import { login } from "../../shopify.server";
import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return { showForm: Boolean(login) };
};

export const meta: MetaFunction = () => [
  { title: "FreshSlot — Delivery & pickup scheduling for Shopify" },
  {
    name: "description",
    content:
      "Cutoff times, daily and per-slot capacity, blackout dates, product targeting, and a delivery or pickup date picker for bakeries, florists, meal prep, and local food brands on Shopify.",
  },
];

const FEATURES = [
  {
    icon: "⏰",
    title: "Cutoffs & prep lead time",
    text: "Same-day delivery disappears after your cutoff, with per-weekday cutoffs and prep lead times by product.",
  },
  {
    icon: "📊",
    title: "Daily & per-slot capacity",
    text: "Cap orders per day and per time slot so your bakery, florist, or kitchen never overbooks.",
  },
  {
    icon: "🚚",
    title: "Delivery or store pickup",
    text: "Run separate local delivery and pickup schedules, with location labels and a storefront mode switch.",
  },
  {
    icon: "🎯",
    title: "Product & collection targeting",
    text: "Apply schedules to specific products or collections, with product targeting winning over collection rules.",
  },
  {
    icon: "📅",
    title: "Blackout dates & overrides",
    text: "Close holidays, open special hours, change cutoff or capacity for one date, and add customer-facing notes.",
  },
  {
    icon: "📦",
    title: "Order tracking & CSV export",
    text: "See today's prep list, upcoming orders, and slot-by-slot details. Export scheduled orders to CSV for fulfillment.",
  },
];

export default function Index() {
  const { showForm } = useLoaderData<typeof loader>();

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div>
          <div className={styles.brand}>
            <span className={styles.logo}>🌿</span>
            <span className={styles.brandName}>FreshSlot</span>
          </div>
          <h1 className={styles.heading}>
            Delivery scheduling for{" "}
            <span className={styles.highlight}>perishable brands</span>
          </h1>
          <p className={styles.lead}>
            Cutoff times, daily and per-slot capacity, delivery or pickup
            modes, blackout dates, and a beautiful date picker — built for
            bakeries, florists, meal prep, and local food brands on Shopify.
          </p>
        </div>

        {showForm ? (
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Open your dashboard</h2>
            <Form method="post" action="/auth/login" className={styles.form}>
              <label className={styles.label}>
                Shop domain
                <input
                  className={styles.input}
                  type="text"
                  name="shop"
                  placeholder="your-store.myshopify.com"
                  autoComplete="url"
                  required
                />
              </label>
              <button className={styles.button} type="submit">
                Log in to FreshSlot
              </button>
            </Form>
          </div>
        ) : null}
      </section>

      <section className={styles.features}>
        <ul className={styles.featureGrid}>
          {FEATURES.map((f) => (
            <li key={f.title} className={styles.featureCard}>
              <span className={styles.featureIcon}>{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.footer}>
        <a href="/privacy">Privacy</a>
        <span> · </span>
        <a href="/support">Support</a>
        <span> · </span>
        <a href="/app">Open app</a>
      </footer>
    </div>
  );
}
