import type { LoaderFunctionArgs } from "react-router";

/**
 * Top-level exit handoff for Shopify billing approval. Loaded inside the app
 * iframe, it redirects the top window to Shopify's confirmation URL.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const exitIframe = url.searchParams.get("exitIframe") ?? "";
  const shop = url.searchParams.get("shop") ?? "";

  if (!exitIframe) {
    return new Response("Missing redirect target.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  let target: URL;
  try {
    target = new URL(exitIframe);
  } catch {
    return new Response("Invalid redirect target.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const allowedHost =
    target.protocol === "https:" &&
    (target.hostname === "admin.shopify.com" ||
      target.hostname === shop ||
      target.hostname.endsWith(".myshopify.com"));
  if (!allowedHost) {
    return new Response("Redirect host is not allowed.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const destination = JSON.stringify(target.toString()).replace(/</g, "\\u003c");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Redirecting to Shopify…</title>
</head>
<body>
  <p>Redirecting to Shopify to finish approving your subscription…</p>
  <script>
    window.top.location.href = ${destination};
  </script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
};
