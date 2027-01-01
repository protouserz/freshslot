import type { LoaderFunctionArgs } from "react-router";
import { SUPPORTED_LOCALES } from "../i18n/config";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Served at /sitemap.xml. The landing page is offered in all 36 supported
// locales with reciprocal hreflang alternates.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const origin = (
    process.env.SHOPIFY_APP_URL || new URL(request.url).origin
  ).replace(/\/$/, "");

  const alternates = [
    ...SUPPORTED_LOCALES.map(
      (code) =>
        `    <xhtml:link rel="alternate" hreflang="${code}" href="${escapeXml(`${origin}/?locale=${code}`)}"/>`,
    ),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${origin}/`)}"/>`,
  ].join("\n");

  const urls = [
    `  <url>\n    <loc>${escapeXml(`${origin}/`)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n${alternates}\n  </url>`,
    `  <url><loc>${escapeXml(`${origin}/privacy`)}</loc><changefreq>monthly</changefreq></url>`,
    `  <url><loc>${escapeXml(`${origin}/terms`)}</loc><changefreq>monthly</changefreq></url>`,
    `  <url><loc>${escapeXml(`${origin}/support`)}</loc><changefreq>monthly</changefreq></url>`,
  ].join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
