import type { LoaderFunctionArgs } from "react-router";

// Public crawler policy, served at GET /robots.txt.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const origin = (
    process.env.SHOPIFY_APP_URL || new URL(request.url).origin
  ).replace(/\/$/, "");
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /app",
    "Disallow: /auth",
    "Disallow: /webhooks",
    "Disallow: /app-proxy",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
