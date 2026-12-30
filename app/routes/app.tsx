import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
  MetaFunction,
} from "react-router";
import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { NavMenu } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import {
  claimReviewPrompt,
  ensureShopSettings,
  getShopSettings,
} from "../models/schedule.server";
import { AppLoadingIndicator } from "../components/AppLoadingIndicator";
import { AppSupportFooter } from "../components/AppSupportFooter";
import { ReviewPrompt } from "../components/ReviewPrompt";
import { SAppNav, SNavLink } from "../components/polaris";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const apiKey = process.env.SHOPIFY_API_KEY || "";

  await ensureShopSettings(session.shop);
  const settings = await getShopSettings(session.shop);

  let promptReview = false;
  const eligibleForReview =
    !settings.reviewPrompted &&
    (settings.totalOrdersScheduled >= 3 || settings.billingPlan === "pro");
  if (eligibleForReview) {
    promptReview = await claimReviewPrompt(session.shop);
  }

  const appUrl = (process.env.SHOPIFY_APP_URL || "").replace(/\/$/, "");

  return {
    apiKey,
    promptReview,
    privacyUrl: appUrl ? `${appUrl}/privacy` : "/privacy",
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  if (formData.get("intent") === "review-prompted") {
    await claimReviewPrompt(session.shop);
    return { ok: true };
  }
  return { ok: false };
};

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  if (!data?.apiKey) return [];
  return [{ name: "shopify-api-key", content: data.apiKey }];
};

export default function App() {
  const { apiKey, promptReview, privacyUrl } = useLoaderData<typeof loader>();

  return (
    <AppProvider apiKey={apiKey}>
      {/* Host admin sidebar */}
      <NavMenu>
        <a href="/app" rel="home">
          Dashboard
        </a>
        <a href="/app/schedules">Schedules</a>
        <a href="/app/orders">Orders</a>
        <a href="/app/billing">Billing</a>
        <a href="/app/support">Support</a>
      </NavMenu>
      {/* Built for Shopify 4.1.4 in-page navigation */}
      <SAppNav>
        <SNavLink href="/app" rel="home">
          Dashboard
        </SNavLink>
        <SNavLink href="/app/schedules">Schedules</SNavLink>
        <SNavLink href="/app/orders">Orders</SNavLink>
        <SNavLink href="/app/billing">Billing</SNavLink>
        <SNavLink href="/app/support">Support</SNavLink>
      </SAppNav>
      <AppLoadingIndicator />
      <ReviewPrompt autoRequest={promptReview} />
      <Outlet />
      <AppSupportFooter privacyUrl={privacyUrl} />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
