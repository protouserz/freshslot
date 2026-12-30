export const loader = async () => {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FreshSlot Privacy Policy</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; max-width: 720px; margin: 3rem auto; padding: 0 1.5rem; color: #1a2e28; line-height: 1.65; }
    h1, h2 { color: #0d7a5f; }
  </style>
</head>
<body>
  <h1>Privacy Policy</h1>
  <p><em>Last updated: July 2026</em></p>

  <h2>What we collect</h2>
  <p>FreshSlot stores your shop domain, OAuth session tokens, delivery schedule configuration, and order delivery metadata (date, time slot) needed to enforce capacity limits.</p>

  <h2>How we use data</h2>
  <p>Data is used solely to operate the app: displaying available delivery slots, tracking daily capacity, and billing through Shopify.</p>

  <h2>Data retention</h2>
  <p>When you uninstall FreshSlot, we delete your schedules, scheduled order records, and session data within 48 hours via Shopify's mandatory webhooks.</p>

  <h2>Contact</h2>
  <p>Questions? Visit <a href="/support">Support</a>.</p>
</body>
</html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
};
