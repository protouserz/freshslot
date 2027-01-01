import { renderLegalPage } from "../utils/legal-page.server";

export const loader = async () => {
  return renderLegalPage({
    title: "Terms of Service",
    description:
      "Terms of service for FreshSlot, a Shopify delivery and pickup scheduling app.",
    active: "terms",
    bodyHtml: `
  <p class="updated">Last updated: January 2027</p>
  <p>These Terms of Service govern your use of FreshSlot (the “App”), a Shopify application that helps merchants manage delivery and pickup cutoff times, capacity, blackout dates, and date/time pickers. By installing or using the App, you agree to these terms.</p>

  <h2>1. Use of the App</h2>
  <p>FreshSlot grants you a non-exclusive, non-transferable right to use the App on Shopify stores you own or manage, in accordance with these terms and Shopify's terms of service. You are responsible for the schedules, products, messages, and other settings you configure and for complying with applicable consumer-protection, food-safety, and delivery laws.</p>

  <h2>2. Plans and billing</h2>
  <p>FreshSlot offers a Free plan and a Pro plan at $9.99 USD per month. Paid subscriptions are billed securely through Shopify and appear on your Shopify invoice. You can upgrade, downgrade, or cancel at any time from the App's Billing page or your Shopify admin. Cancellations take effect at the end of the current billing period unless Shopify states otherwise; the Free plan remains available after cancellation. Prices and plan features may change with advance notice.</p>

  <h2>3. Merchant responsibilities</h2>
  <ul>
    <li>Provide accurate store information and maintain the security of your Shopify account.</li>
    <li>Use the App only for lawful scheduling and fulfillment of orders.</li>
    <li>Do not attempt to probe, disrupt, reverse engineer, or abuse the App or its infrastructure.</li>
    <li>Keep your own backups of order and schedule data you need for tax, accounting, or legal purposes.</li>
  </ul>

  <h2>4. Availability and changes</h2>
  <p>We work to keep FreshSlot available and reliable, but the App is provided on an “as is” and “as available” basis without warranties of any kind. We may release updates, improve features, or modify the App from time to time. We are not liable for indirect, incidental, special, or consequential damages, or for lost profits or data, to the fullest extent permitted by law.</p>

  <h2>5. Data and privacy</h2>
  <p>Our <a href="/privacy">Privacy Policy</a> describes the data the App processes and how it is protected. When you uninstall the App, we delete your store's FreshSlot data in accordance with Shopify's mandatory uninstall and privacy webhooks.</p>

  <h2>6. Termination</h2>
  <p>You may stop using FreshSlot at any time by uninstalling it from your Shopify admin. We may suspend access if these terms are breached or if required to protect the App, its users, or Shopify merchants.</p>

  <h2>7. Contact</h2>
  <p>Questions about these terms? Visit <a href="/support">Support</a> or email <a href="mailto:${process.env.SUPPORT_EMAIL?.trim() || "support@jitechnologysolutions.com"}">${process.env.SUPPORT_EMAIL?.trim() || "support@jitechnologysolutions.com"}</a>.</p>
`,
  });
};
