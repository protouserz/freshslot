# FreshSlot feature delivery matrix

This matrix tracks shipped capabilities and the evidence for each. Every checked
item is implemented in the codebase and covered by the test suite (`npm test`).

## Core scheduling

- [x] **Delivery, pickup, and shipping modes** — schedules carry a fulfillment mode and the widget switches labels, slots, and copy accordingly (`app/models/schedule.server.ts`, widget `mode` setting).
- [x] **Same-day cutoff + per-weekday cutoff overrides** — cutoffs are computed per weekday with merchant-configured cutoff time and timezone (`app/utils/cutoff.server.ts`).
- [x] **Prep / lead time** — global schedule lead time plus per-product prep hours, both added on top of the cutoff calculation.
- [x] **Daily order capacity** — per-day order cap enforced when slots are generated and orders recorded.
- [x] **Per-slot capacity** — time-slot capacity limits with live remaining counts.
- [x] **Blackout dates, closed weekdays, and US holiday presets** — blocked dates stored on schedule with one-click holiday presets and date-specific overrides (closed, extra capacity, cutoff, note).
- [x] **Store-wide vacation / pause mode** — dashboard pause with optional end date and customer-facing message; the app proxy short-circuits and the widget shows the pause notice.

## Targeting & rules

- [x] **Product and collection targeting** — Pro rules apply to specific products or collections with specificity ranking (product rules win over collection rules, which win over schedule defaults).
- [x] **Per-product scheduling rules** — prep lead time, cutoff override, available weekdays, and "hide delivery picker for this product".
- [x] **Postal / ZIP code zones** — allowlist or blocklist with exact codes and `prefix*` wildcards, plus a customer-facing postal checker through the app proxy.
- [x] **Multi-location schedules** — duplicate schedule action clones a location's rules; unlimited active schedules on Pro.

## Merchant admin

- [x] **Orders dashboard** — Today / Upcoming / All / Cancelled views, search, and status filters.
- [x] **Monthly delivery calendar** — per-day order counts with day filtering.
- [x] **CSV export and order history** — Pro export of scheduled delivery orders for kitchen prep or reporting.
- [x] **Shopify Billing / pricing integration** — Free and Pro plans enforced via the Shopify Billing API (`app/utils/billing.server.ts`), with plan gating on Pro features.
- [x] **App blocks for product and cart pages** — Polaris 2 admin with theme app extension blocks plus app proxy API.

## Storefront widget

- [x] **Buttons or calendar layout** — theme-inheriting styling, accent color option, countdown to today's cutoff, next-available date badge, and live capacity badges.
- [x] **Stale-date auto-refresh** — widget refreshes every 60 seconds and re-picks invalid selections when capacity or cutoffs change.
- [x] **36-language localization (i18n)** — message catalogs in `app/i18n/locales/*.json` for all 35 languages plus English, with RTL support for Arabic, Hebrew, and Urdu and `hreflang` alternates in the sitemap.

## Platform, security & operations

- [x] **GDPR/compliance webhooks** — `customers/data_request`, `customers/redact`, and `shop/redact` handlers in the webhooks compliance route, matching `shopify.app.toml`.
- [x] **Health monitor endpoint** — `/health` returns `{ ok, service, commit, localeCount }` using `SOURCE_COMMIT`, consumed by Coolify health checks and release verification.
- [x] **Legal & SEO routes** — `/privacy`, `/terms`, `/support`, `/sitemap.xml` (with all locale alternates), and `/robots.txt`.
- [x] **Docker + Coolify deployment** — multi-stage `Dockerfile`, persistent SQLite volume at `/data/production.sqlite`, and documented deploy runbook in `docs/DEPLOY.md`.
- [x] **Test suite** — Vitest coverage across cutoff logic, capacity, targeting, proxy, billing, compliance, and localization (`npm test`, 90+ tests).

## Deferred / not shipped

- [ ] Shopify Checkout Functions validation and short-lived slot holds (tracked in `docs/COMPETITORS.md` as deferred).
- [ ] `orders/create` & `orders/cancelled` webhook subscriptions — platform-blocked pending Shopify protected customer data approval; route handlers, tests, and capacity logic ship now and the subscriptions are re-enabled after approval.
- [ ] Delivery rate/surcharge integration via CarrierService (deferred).
- [ ] Email/SMS reminders and Google Calendar sync (platform-blocked on extra scopes/credentials).
- [ ] Dedicated kitchen ticket / receipt printing (deferred).
