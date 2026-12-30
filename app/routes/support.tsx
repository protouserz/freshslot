export const loader = async () => {
  const email =
    process.env.SUPPORT_EMAIL?.trim() || "support@freshslot.app";

  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FreshSlot Support</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; max-width: 640px; margin: 3rem auto; padding: 0 1.5rem; color: #1a2e28; line-height: 1.6; }
    h1 { color: #0d7a5f; }
    a { color: #0d7a5f; }
  </style>
</head>
<body>
  <h1>FreshSlot Support</h1>
  <p>Need help with delivery schedules, cutoff times, or the theme picker?</p>
  <p>Email us at <a href="mailto:${email}">${email}</a>.</p>
  <p>We typically respond within one business day.</p>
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
