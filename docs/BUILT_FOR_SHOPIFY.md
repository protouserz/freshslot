# Built for Shopify — FreshSlot status map

Tracked against [Built for Shopify requirements](https://shopify.dev/docs/apps/launch/built-for-shopify/requirements). This file separates **verified in code** from **Partner-traffic checks** that can only go green after launch.

## Verified in code

| Area | Status | Evidence |
|------|--------|----------|
| Embedded admin + session tokens | Pass | `app/root.tsx` loads `app-bridge.js` + `polaris-2.js` and `shopify-api-key`; `app/routes/app.tsx` uses `AppProvider` + `authenticate.admin` |
| In-app navigation (`s-app-nav`) | Pass | `app/routes/app.tsx` defines `SAppNav` with Dashboard (`rel="home"`), Schedules, Orders, Billing, Support |
| Polaris 2 web components | Pass | `s-page`, `s-button`, `s-link`, `s-stack`, `s-banner`, `s-badge` used throughout routes |
| Contextual Save Bar | Pass | Schedule create/edit `<Form data-save-bar>` |
| Product/collection picker | Pass | `ProductPickerField` + `ProductOverridesEditor` use App Bridge Resource Picker |
| Admin deep links | Pass | `AdminLink` converts `admin.shopify.com` URLs to `shopify://admin/...`; order links use `shopify://admin/orders/...` |
| Theme app extension | Pass | `extensions/freshslot-widget` (product + cart blocks, buttons/calendar layouts, delivery/pickup switch, capacity tags) |
| Theme block status check | Pass | `ThemeWidgetStatus` calls App Bridge `shopify.app.extensions()` / theme detection |
| Least-privilege scopes | Pass | `read_products,read_orders`, plus `write_app_proxy` (required for the app proxy); no customer or order-write scopes |
| POS embedding opt-out | Pass | `[pos] embedded = false` in both app configs |
| No outbound network access | Pass | `[network_access] allowed_sources = []` |
| Billing API + top-level confirmation | Pass | `app/routes/app.billing.tsx` creates subscription, stores pending plan, redirects via `auth.exit-iframe.tsx` allowed-host handoff to Shopify |
| Billing webhook sync | Pass | `app_subscriptions/update` webhook → `webhooks.app.subscriptions_update.tsx`; also reconciled on dashboard/billing load via `billing.check()` |
| Billing cancel / downgrade | Pass | Cancel active subscriptions, clear pending plan, return to Free |
| Mandatory compliance webhooks | Pass | `webhooks.compliance.tsx` handles `customers/data_request`, `customers/redact`, `shop/redact` |
| Uninstall cleanup | Pass | `webhooks.app.uninstalled.tsx` removes shop data + sessions |
| Order lifecycle webhooks | Implemented (pending approval) | `webhooks.orders.create.tsx` records scheduled orders; `webhooks.orders.cancelled.tsx` marks them cancelled and frees capacity. Subscriptions are declared only after Shopify approves protected customer data access; the handlers and tests are already in place. |
| Storefront performance | Pass (hygiene) | App proxy responses cached in-memory with `Vary: Cookie`; `Cache-Control: private, max-age=15, stale-while-revalidate=30`; widget uses deferred script + schema CDN assets only |
| Storefront API security | Pass | App proxy HMAC auth via `authenticate.public.appProxy`; production rejects unsigned `?shop=` fallback; input validation and `nosniff` headers |
| Health checks + fix actions | Pass | `/health` route for uptime; in-app `getShopHealth` with direct fix links (create schedule, billing, app URL) |
| Setup onboarding | Pass | Dismissible `SetupGuide` on Dashboard; quick-start steps on Support page |
| Review prompt | Pass | `ReviewPrompt` shown once after Pro activation or 3+ scheduled orders |
| Order visibility | Pass | Orders page with Today / Upcoming / All / Cancelled tabs, search, admin deep links, CSV export |
| Automated tests | Pass | 70 Vitest tests across slots, schedules, validation, proxy cache, CSV, policy, webhook extraction |
| API version consistency | Pass | App config + theme extension on `2026-10` |
| Public legal/support/SEO routes | Pass | `/privacy`, `/support`, `/robots.txt`, `/sitemap.xml` |

## Partner-traffic / post-launch criteria

| Criterion | Status | Action |
|-----------|--------|--------|
| Admin Web Vitals (LCP ≤ 2.5s, CLS ≤ 0.1, INP ≤ 200ms, p75) | Pending traffic | Keep production always-on; collect ≥100 samples / 28 days |
| Storefront Lighthouse impact | Pending measurement | Measure Home 17% / Product 40% / Collection 43% before and after installing the block |
| ≥50 net paid installs | Pending | Distribution and marketing |
| ≥5 reviews + rating floor | Pending | Review prompt after first scheduled order / Pro upgrade |
| Apply for Built for Shopify | Pending | After automated criteria are green in Partners → Distribution |

## Deploy checklist after changes

1. Run verification locally:

```bash
npm run typecheck
npm test
npm run build
```

2. Update production URLs in the active `shopify.app*.toml` if needed.
3. Deploy app + theme extension: `npm run deploy`.
4. Re-open the app in Shopify admin so merchants pick up the latest app proxy/widget assets.
5. Place one test scheduled order and cancel it to confirm webhook + capacity sync.
