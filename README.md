# FreshSlot

Shopify app for **delivery/pickup cutoffs, daily and per-slot capacity, blackout dates, and date/time slot picking** — built for bakeries, florists, meal-prep kitchens, and local perishable brands.

## Features

- **Schedules** — industry templates (bakery, florist, meal prep, custom), local delivery / store pickup / shipping fulfillment modes, location labels, duplicate schedule action
- **Cutoffs & prep lead time** — default same-day cutoff, per-weekday cutoff overrides, prep hours, booking horizon
- **Capacity** — daily order cap and per-slot cap, plus 7-day capacity overview
- **Dates** — blackout dates with one-click US holiday presets, and date overrides (`capacity`, `cutoff`, `note`, or `closed`; can open a normally closed day)
- **Vacation / pause mode** — pause new orders through a date with a customer-facing message and automatic expiry
- **Postal code zones** — allowlist or blocklist delivery by exact postcode or `prefix*`, with a storefront postal-code checker and custom messages
- **Targeting & per-product rules (Pro)** — product/collection targeting, specificity ranking, and per-product prep lead time, cutoff time, available weekdays, or hide the picker
- **Theme widget** — buttons or calendar layout, accent color, delivery/pickup/shipping switch, live spots-left badges, cutoff countdown, next-available date, stale-date auto-refresh
- **Orders** — Today / Upcoming / Calendar / All / Cancelled views, month calendar with per-day counts, search, admin deep links, cancellation sync, CSV export (Pro)
- **Built for Shopify admin** — App Bridge + Polaris 2 web components, contextual save bar, `s-app-nav`, setup guide, health checks with fix actions, theme block status, review prompt
- **Billing** — Free (1 active schedule) and Pro ($9.99/mo: unlimited schedules, targeting, order history, CSV export) with top-level exit-iframe confirmation and `app_subscriptions/update` sync
- **Performance & security** — in-memory proxy cache with invalidation, HMAC app proxy auth, least-privilege scopes, GDPR compliance webhooks, uninstall cleanup

## Prerequisites

1. [Shopify Partners account](https://partners.shopify.com/signup)
2. Node.js 22.12+ (see `package.json` engines)
3. A development store linked to your Partner org

## Setup

```bash
cd ~/projects/freshslot
npm install
npx prisma migrate dev --name init
```

Copy `.env.example` to `.env`, fill in your credentials, then link and run:

```bash
npm run dev
```

Press `p` to open the app in your dev store admin.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

## Merchant workflow

1. **Create schedule** — Admin → Create schedule → pick a template (bakery, florist, meal prep, custom), configure fulfillment, cutoffs, capacity, and dates, then save
2. **Activate** — set status to Active
3. **Theme** — Online Store → Customize → Product or Cart template → Add block → **FreshSlot delivery picker**
4. **Monitor** — Dashboard shows 7-day capacity and health checks; Orders shows today's prep list and upcoming orders

## Pricing

| Plan | Price | Highlights |
|------|-------|------------|
| Free | $0 | 1 active schedule, delivery/pickup/shipping scheduling, capacity, postal zones, pause mode, calendar, widget, order tracking |
| Pro | $9.99 / month | Unlimited schedules, product/collection targeting, per-product rules, full order history, search, CSV export |

## Architecture

- React Router 7 + `@shopify/shopify-app-react-router`
- Prisma + SQLite (use a persistent disk/volume in production)
- Theme app extension + app proxy (`/apps/freshslot/slots`)
- Shopify Billing API + exit-iframe confirmation
- Vitest test suite
- Docker image + `docker-compose.coolify.yml` for Hetzner/Coolify

## Deploy & launch docs

- [`docs/HETZNER_COOLIFY.md`](docs/HETZNER_COOLIFY.md) — self-host on a Hetzner Cloud server with Coolify (persistent SQLite volume, HTTPS, Shopify URL wiring)
- [`docs/COMPETITORS.md`](docs/COMPETITORS.md) — competitor landscape (Readyby, Pickeasy, Bird, OrderRules, TruBytes, SUNNY), feature matrix, and remaining gaps
- [`docs/APP_STORE.md`](docs/APP_STORE.md) — production deploy, QA checklist, listing copy, submission
- [`docs/BUILT_FOR_SHOPIFY.md`](docs/BUILT_FOR_SHOPIFY.md) — Built for Shopify status map and verification evidence

## Related apps

- **BundleStack** — quantity breaks / AOV (sibling app, same merchant profile)
