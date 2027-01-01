import type { LoaderFunctionArgs } from "react-router";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
} from "react-router";
import { directionFor, resolveLocale } from "./i18n/config";
import "./global.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const isAppRoute =
    url.pathname.startsWith("/app") ||
    url.pathname.startsWith("/auth") ||
    url.searchParams.has("host") ||
    url.searchParams.get("embedded") === "1";
  // The embedded admin is localized by Shopify (Polaris + App Bridge). Public
  // pages negotiate one of the 36 supported locales for lang/dir/SEO.
  const locale = isAppRoute ? "en" : resolveLocale(request);

  return {
    apiKey: isAppRoute ? process.env.SHOPIFY_API_KEY || "" : "",
    locale,
    dir: directionFor(locale),
  };
};

export default function App() {
  const { apiKey, locale, dir } = useLoaderData<typeof loader>();

  return (
    <html lang={locale} dir={dir}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <meta name="theme-color" content="#0f6b4f" />
        {apiKey ? (
          <>
            <link rel="preconnect" href="https://cdn.shopify.com/" />
            <link
              rel="stylesheet"
              href="https://cdn.shopify.com/static/fonts/inter/v4/styles.css"
            />
            <meta name="shopify-api-key" content={apiKey} />
            <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js" />
            <script src="https://cdn.shopify.com/shopifycloud/polaris-2.js" />
          </>
        ) : null}
        <Meta />
        <Links />
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
