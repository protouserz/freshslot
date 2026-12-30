import type { LoaderFunctionArgs } from "react-router";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const origin = (
    process.env.SHOPIFY_APP_URL || new URL(request.url).origin
  ).replace(/\/$/, "");
  const urls = ["", "/support", "/privacy"].map(
    (path) =>
      `  <url><loc>${origin}${path}</loc><changefreq>monthly</changefreq></url>`,
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
