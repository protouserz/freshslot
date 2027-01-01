# Shopify App Store — FreshSlot launch checklist

Use this checklist to publish FreshSlot on the Shopify App Store.

## Prerequisites

- [Shopify Partners](https://partners.shopify.com) account with the FreshSlot app
- Production host with HTTPS and **persistent storage** for SQLite (Fly.io volume recommended — see below)
- **1200×1200** app icon (PNG/JPEG)
- **3–6 screenshots** of the embedded admin (1600×900 recommended)
- **Demo screencast** showing install → create schedule → add theme block → place a scheduled order
- Public legal/support pages (included): `/privacy`, `/support`
- Support email (set `SUPPORT_EMAIL`, without the word "Shopify")
- Working test instructions + demo store URL for reviewers

## Step 1 — Deploy to production

The app binds to `PORT` and exposes `GET /health` for health checks. SQLite stores sessions, schedules, and scheduled orders — use a **persistent disk or volume**.

### Option A: Fly.io (recommended — Dockerfile + `fly.toml` included)

```bash
fly auth login
fly apps create freshslot --machines
fly volumes create freshslot_data --size 1 -a freshslot -y

fly secrets set \
  SHOPIFY_API_KEY=your_key \
  SHOPIFY_API_SECRET=your_secret \
  SCOPES=read_products,read_orders,write_app_proxy \
  SHOPIFY_APP_URL=https://freshslot.fly.dev \
  DATABASE_URL=file:/data/production.sqlite \
  -a freshslot

fly deploy -a freshslot
```

Set `SHOPIFY_BILLING_TEST=false` (or omit it) in production so real Shopify charges are used.

### Option B: Render / Railway / VPS

1. Build: `npm run build`
2. Start: `npm run docker-start` (runs `prisma migrate deploy`, then serves the build)
3. Required env vars: `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, `SCOPES=read_products,read_orders,write_app_proxy`, `DATABASE_URL`
4. **Persistent storage required** — Render's free tier has an ephemeral filesystem (the SQLite DB resets on redeploy/restart). Use a paid Render disk, Fly volume, Railway volume, or a host with persistent disk.

## Step 2 — Finish Shopify app configuration

1. Link the correct config: `shopify app config use` and pick `shopify.app.toml` (or `shopify.app.freshslot.toml`).
2. Replace `client_id` with your Partners client ID if it is still a placeholder.
3. Replace `your-production-domain.com` in `shopify.app.toml` with your production HTTPS domain:
   - `application_url`
   - `[auth] redirect_urls` (`/auth/callback`, `/auth/shopify/callback`)
   - `[app_proxy] url` (`https://YOUR-DOMAIN/app-proxy`)
4. Confirm these webhooks are configured (already in the shipped config):
   - `customers/data_request`, `customers/redact`, `shop/redact` → `/webhooks/compliance`
   - `app/scopes_update` → `/webhooks/app/scopes_update`
   - `app/uninstalled` → `/webhooks/app/uninstalled`
   - `app_subscriptions/update` → `/webhooks/app/subscriptions_update`
   - `app/subscriptions_update` → `/webhooks/app/subscriptions_update`
   - Order lifecycle webhooks (`orders/create` → `/webhooks/orders/create`,
     `orders/cancelled` → `/webhooks/orders/cancelled`) are implemented but
     their subscriptions are commented out in the TOML pending Shopify
     approval for **protected customer data** (Partner Dashboard → App →
     API access → Protected customer data access). After approval, uncomment
     them in `shopify.app.toml` and run `npm run deploy` again.
5. Confirm the app proxy: prefix `apps`, subpath `freshslot` (storefront URL `/apps/freshslot/slots`).
6. Deploy config + theme extension:

```bash
npm run deploy
```

7. Settings that must match production env: scopes `read_products,read_orders,write_app_proxy` (`write_app_proxy` is required because the app declares an app proxy).

## Step 3 — Manual QA before submission

- [ ] Install on a fresh dev store from the Partners preview link
- [ ] Dashboard loads embedded without console errors; setup guide, health checks, and nav render
- [ ] Create a Free schedule with same-day cutoff, weekday override, blackout date, and a date override
- [ ] Add a second schedule and confirm the Free plan limit prompts an upgrade
- [ ] Add the **FreshSlot delivery picker** block in the theme editor (product and cart templates)
- [ ] Storefront widget loads dates/slots from `/apps/freshslot/slots` and injects cart attributes
- [ ] Place a test order → appears under Orders with date/slot and reserves capacity
- [ ] Cancel the order in Shopify admin → record moves to Cancelled in FreshSlot
- [ ] Upgrade to Pro in test mode (`SHOPIFY_BILLING_TEST=true`) → Shopify approval opens at top level → returns as Pro
- [ ] Pro features work: multiple schedules, product/collection picker targeting, per-product prep overrides, CSV export
- [ ] Cancel Pro subscription → returns to Free; unlimited schedules stop serving on storefront
- [ ] `/privacy` and `/support` load publicly without auth
- [ ] Uninstall the app → schedules, orders, settings, and sessions are removed
- [ ] `npm run typecheck`, `npm test`, and `npm run build` all pass

## Step 4 — App Store listing copy

**App name:** FreshSlot — Delivery & Pickup Scheduling

**Subtitle / tagline:** Cutoffs, capacity limits, and date pickers for local delivery and store pickup

**Description:**

> FreshSlot helps bakeries, florists, meal-prep kitchens, and local food brands take control of delivery and pickup orders on Shopify.
>
> Set same-day cutoffs (with per-weekday overrides), prep lead times, booking horizons, daily and per-slot capacity limits, blackout dates, and date-specific hours. Run separate local delivery and store-pickup schedules, and target schedules to specific products or collections on Pro.
>
> The FreshSlot delivery picker app block adds a themed date-and-time picker to product or cart pages, showing live spots left and attaching the chosen date, slot, and fulfillment method to the order. Scheduled orders appear in FreshSlot with today's prep list, upcoming orders, cancellation sync, and CSV export.
>
> **Free:** 1 active schedule with core scheduling, capacity, widgets, and order tracking.
>
> **Pro ($9.99/month):** Unlimited schedules, product/collection targeting, per-product prep overrides, full order history, and CSV export.

**Key benefits:**
- Stop overbooking with daily and per-slot capacity caps
- Cutoff times, weekday overrides, prep lead times, and blackout dates
- Local delivery and store pickup modes with a customer-facing switch
- Live spots-left badges on product and cart pages
- Prep list, cancellation sync, and CSV export

**Pricing:** Free; Pro $9.99/month (billed by Shopify; cancel anytime)

**Support URL:** `https://YOUR-DOMAIN/support` (or `SUPPORT_EMAIL`)

**Privacy policy URL:** `https://YOUR-DOMAIN/privacy`

**Test instructions for reviewers:**
1. Install the app on the demo store.
2. Open Dashboard → Create schedule, keep the Bakery template, and confirm it is Active.
3. In the theme editor, add **FreshSlot delivery picker** to a product template.
4. Visit the product page, choose a date/time, add to cart, and place a test order.
5. Open FreshSlot → Orders to confirm the order appears, then test CSV export on Pro.

## Step 5 — Submit

1. Partners Dashboard → **Apps → FreshSlot → Distribution**
2. Upload icon, screenshots, and screencast.
3. Paste listing copy, pricing, support, and privacy URLs.
4. Set availability and submit for review.
