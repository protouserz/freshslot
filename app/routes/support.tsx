import { renderLegalPage } from "../utils/legal-page.server";

export const loader = async () => {
  const email =
    process.env.SUPPORT_EMAIL?.trim() || "support@jitechnologysolutions.com";

  return renderLegalPage({
    title: "FreshSlot Support",
    description:
      "Get help with FreshSlot delivery schedules, cutoff times, capacity limits, and the storefront delivery picker.",
    active: "support",
    bodyHtml: `
  <p class="updated">We typically respond within one business day.</p>
  <p>Need help with delivery schedules, cutoff times, capacity limits, postal zones, or the FreshSlot theme picker? We are here to help.</p>

  <h2>Contact us</h2>
  <p>Email <a href="mailto:${email}">${email}</a> with your shop domain and a short description of the issue. Screenshots or the affected order number help us resolve things faster.</p>

  <h2>Quick fixes</h2>
  <ul>
    <li><strong>Picker not showing:</strong> In Shopify admin, open Online Store → Themes → Customize and add the <em>FreshSlot delivery picker</em> block to the product or cart template.</li>
    <li><strong>No dates available:</strong> Check store-wide pause mode, blackout dates, closed weekdays, booking horizon, and postal-code delivery rules.</li>
    <li><strong>Want to change plans:</strong> Open FreshSlot → Billing in your Shopify admin to upgrade to Pro or cancel at any time.</li>
    <li><strong>Need to uninstall:</strong> Remove FreshSlot from Apps in Shopify admin. Your schedules and order data are cleaned up automatically.</li>
  </ul>

  <h2>Helpful links</h2>
  <ul>
    <li><a href="/privacy">Privacy Policy</a></li>
    <li><a href="/terms">Terms of Service</a></li>
    <li><a href="/">FreshSlot home</a></li>
  </ul>
`,
  });
};
