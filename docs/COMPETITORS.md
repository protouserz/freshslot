# FreshSlot competitor landscape & feature parity

Research snapshot: **December 2026**, based on public Shopify App Store listings
and vendor feature pages for Readyby, Pickeasy, Bird (Pickup & Delivery Date),
OrderRules, TruBytes Delivery Date Manager, and SUNNY Delivery Date & Pickup
(plus cross-checks with Bloom, Zapiet, Stellar, and Buunto comparisons).

## Positioning

FreshSlot competes in **Shopify delivery & pickup date/time scheduling** for
bakeries, florists, meal-prep kitchens, local food makers, and multi-location
retail pickup. Its differentiators are:

- **Fast, lightweight storefront widget** (buttons or calendar layout, theme
  app blocks on product/cart templates, app-proxy API, no jQuery).
- **Clear, fair pricing** — Free tier for one active schedule, Pro at $9.99/mo
  for unlimited schedules, targeting, per-product rules, full order history,
  search, and CSV export.
- **Self-hosted friendly** — one Docker container + SQLite persistent volume,
  deployable on Hetzner with Coolify (see `docs/HETZNER_COOLIFY.md`).

## Feature matrix

| Capability | Competitors | FreshSlot |
|---|---|---|
| Delivery / pickup / shipping date picker + time slots | Readyby, Pickeasy, Bird, OrderRules, SUNNY, TruBytes | Yes (delivery, pickup, shipping) |
| Same-day cutoff + per-weekday cutoffs | Readyby, Pickeasy, Bird, SUNNY | Yes |
| Prep / lead time (global + per product) | All | Yes |
| Daily order cap + per-slot cap | All | Yes |
| Date overrides (closed, extra capacity, cutoff, note) | Most | Yes |
| Blackout dates + closed weekdays | All | Yes, plus one-click US holiday presets |
| Vacation / pause order intake | Blackout Dates apps, OrderRules store hours | Yes (dashboard pause through date + customer message) |
| Multi-location pickup/delivery | Pickeasy (up to 20), Bird, Readyby | Yes via per-location schedules + labels (unlimited on Pro) |
| Product & collection targeting with specificity ranking | Bird, Pickeasy, OrderRules, TruBytes | Yes (Pro) |
| Per-product cutoff, available weekdays, hide picker | Pickeasy, Bird, OrderRules | Yes |
| Postal / ZIP code zones (allowlist or blocklist, prefix wildcards) | Pickeasy, Bird, SUNNY, TruBytes | Yes (exact or `prefix*`, customer prompt in widget) |
| Stale-date protection | Bird (expiry), SUNNY (hold), OrderRules (checkout function) | Partial — widget auto-refreshes every 60s and re-picks invalid selections; capacity enforced when orders are recorded. Checkout Functions enforcement is not yet implemented. |
| Countdown to today's cutoff | TruBytes, SUNNY | Yes (widget setting) |
| Next available date badge | OrderRules, SUNNY | Yes (widget setting) |
| Live capacity badges on dates | Bird, SUNNY | Yes |
| Orders dashboard by date (Today / Upcoming / All / Cancelled) | Most | Yes |
| Admin delivery calendar | SUNNY, Pickeasy | Yes (month calendar with per-day counts + day filter) |
| Search + CSV export | All paid tiers | Yes (Pro) |
| Duplicate schedule / location | Most | Yes |
| Per-order prep sheets / kitchen tickets / POS pickup | Readyby, OrderRules Premium, SUNNY | Print-friendly orders table (browser print); dedicated kitchen tickets and POS pickup are not yet implemented |
| Delivery rates/surcharges by zone or slot | Pickeasy, Bird, TruBytes, SUNNY | Not implemented (no live shipping-rate integration) |
| Checkout-enforced validation (Shopify Function) | OrderRules | Not implemented (see stale-date row) |
| Email/SMS reminders, Google Calendar sync, courier integrations | Bird, Readyby, Pickeasy, Bloom | Not implemented |

## What was added for this pass

- **Shipping fulfillment mode** alongside local delivery and store pickup,
  including widget mode switching and order/CSV reporting.
- **Postal code delivery area rules** on schedules (`off` / `allow` / `block`),
  prefix wildcard patterns, custom customer messages, and a storefront postal
  code checker powered by the app proxy.
- **Per-product scheduling rules** — prep lead time, cutoff override, available
  weekdays, and "hide delivery picker for this product".
- **Store-wide pause / vacation mode** on the dashboard with a customer message,
  proxy short-circuiting, health-check warning, and automatic expiry.
- **Storefront widget upgrades** — countdown to today's cutoff, next-available
  date, stale-date auto-refresh, pause and postal-code states, 60s background
  refresh, and safer product-form detection so cart pages use cart attributes.
- **Admin upgrades** — monthly delivery calendar with per-day counts and day
  filtering on Scheduled orders, duplicate schedule action, US holiday quick-add
  presets for blackout dates.
- **Hetzner + Coolify deployment** — persistent-volume Compose file, `HOST`
  binding update in the Dockerfile, and a step-by-step guide.

## Competitive gaps to consider next

1. **Shopify Functions checkout validation** (OrderRules' main moat) and
   short-lived slot holds to prevent double-booking during checkout.
2. **Delivery rate integrations** (Shopify CarrierService or local delivery
   rate rules) for postcode/slot surcharges and minimum order values.
3. **Email/SMS notifications, Google Calendar sync, and POS pickup flows**
   (requires additional scopes and external credentials).
4. **Kitchen ticket / receipt printer output** and per-order prep sheets.
5. **Localization** of storefront widget strings (translation files and
   currency/date formatting).
