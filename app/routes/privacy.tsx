import { renderLegalPage } from "../utils/legal-page.server";

export const loader = async () => {
  return renderLegalPage({
    title: "Privacy Policy",
    description:
      "How FreshSlot collects, uses, retains, and protects merchant and order data.",
    active: "privacy",
    bodyHtml: `
  <p class="updated">Last updated: January 2027</p>

  <h2>What we collect</h2>
  <p>When you install FreshSlot, we store your shop domain, Shopify OAuth session tokens, app configuration and preferences, delivery and pickup schedules, scheduled-order metadata (date, time slot, fulfillment mode, and order identifiers), and billing plan status. We do not collect customer payment details or passwords. The theme widget and storefront app proxy receive a selected date, time slot, and postal code from shoppers only to check availability and record the scheduled order.</p>

  <h2>How we use data</h2>
  <p>We use this data solely to operate the App: showing available delivery and pickup slots, enforcing cutoff and capacity limits, displaying scheduled orders in your dashboard, providing CSV exports, and requesting billing confirmation through Shopify. We do not sell personal information or use it for advertising.</p>

  <h2>Service providers</h2>
  <p>FreshSlot relies on Shopify for app installation, authentication, billing, and mandatory webhooks, and on our hosting provider (Hetzner/Coolify) to run the application and store its SQLite database. These providers process data on our behalf under appropriate safeguards.</p>

  <h2>Cookies and localization</h2>
  <p>Our public landing page stores a <code>freshslot_locale</code> cookie to remember your language choice among the 36 supported languages. The embedded admin relies on Shopify session tokens and Shopify's own cookies. We do not use third-party advertising cookies.</p>

  <h2>Data retention and deletion</h2>
  <p>Scheduled-order records are retained while the App is installed so you can fulfill and export them. When you uninstall FreshSlot, we delete your schedules, scheduled-order records, settings, and session data within 48 hours via Shopify's mandatory <code>app/uninstalled</code> webhook and cleanup process. We also honor Shopify's GDPR compliance webhooks: <code>customers/data_request</code> returns the shop's stored data to the merchant, <code>customers/redact</code> removes customer-linked order metadata, and <code>shop/redact</code> removes remaining shop data.</p>

  <h2>Your rights</h2>
  <p>Merchants and their customers may request access, correction, or deletion of personal data, and may object to processing where applicable law provides those rights. Submit requests through your Shopify admin or our <a href="/support">Support</a> page; we respond within the timeframes required by applicable privacy laws, including the GDPR and CCPA/CPRA.</p>

  <h2>Security</h2>
  <p>We use HTTPS, least-privilege Shopify scopes, HMAC-verified app proxy requests, and restricted access controls. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.</p>

  <h2>Changes and contact</h2>
  <p>We may update this policy as the App evolves and will revise the “Last updated” date above. Questions? Visit <a href="/support">Support</a> or email <a href="mailto:${process.env.SUPPORT_EMAIL?.trim() || "support@jitechnologysolutions.com"}">${process.env.SUPPORT_EMAIL?.trim() || "support@jitechnologysolutions.com"}</a>.</p>
`,
  });
};
