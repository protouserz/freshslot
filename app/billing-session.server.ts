import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { BillingError } from "@shopify/shopify-api";
import {
  shopifyBillingConfig,
  SHOPIFY_BILLING_PLANS,
  type ShopifyBillingPlanName,
} from "./billing.shopify";

export const SHOPIFY_APP_HANDLE = "freshslot";

export function getShopifyAppPricingUrl(
  shop: string,
  appHandle = SHOPIFY_APP_HANDLE,
): string {
  const storeHandle = shop.replace(".myshopify.com", "");
  return `https://admin.shopify.com/store/${storeHandle}/charges/${appHandle}/pricing_plans`;
}

export function usesShopifyAppPricingSubscriptions(
  activeSubscriptionNames: string[],
): boolean {
  if (activeSubscriptionNames.length === 0) return false;

  return !activeSubscriptionNames.some((name) =>
    (Object.values(SHOPIFY_BILLING_PLANS) as string[]).includes(name),
  );
}

const APP_SUBSCRIPTION_CREATE = `#graphql
  mutation AppSubscriptionCreate(
    $name: String!
    $returnUrl: URL!
    $test: Boolean
    $lineItems: [AppSubscriptionLineItemInput!]!
  ) {
    appSubscriptionCreate(
      name: $name
      returnUrl: $returnUrl
      test: $test
      lineItems: $lineItems
    ) {
      confirmationUrl
      userErrors {
        field
        message
      }
    }
  }
`;

export async function isPartnerDevelopmentStore(
  admin: AdminApiContext,
): Promise<boolean> {
  try {
    const response = await admin.graphql(
      `#graphql
        query FreshSlotBillingShopPlan {
          shop {
            plan {
              partnerDevelopment
            }
          }
        }`,
    );
    const json = await response.json();
    return Boolean(json.data?.shop?.plan?.partnerDevelopment);
  } catch {
    return process.env.NODE_ENV !== "production";
  }
}

export async function resolveBillingTestMode(
  admin: AdminApiContext,
): Promise<boolean> {
  if (await isPartnerDevelopmentStore(admin)) {
    return true;
  }

  if (process.env.SHOPIFY_BILLING_TEST === "true") {
    return true;
  }

  if (process.env.SHOPIFY_BILLING_TEST === "false") {
    return false;
  }

  return process.env.NODE_ENV !== "production";
}

export function billingReturnUrl(request: Request): string {
  const appUrl = (
    process.env.SHOPIFY_APP_URL || new URL(request.url).origin
  ).replace(/\/$/, "");
  return `${appUrl}/app/billing`;
}

export function buildExitIframePath(
  request: Request,
  shop: string,
  confirmationUrl: string,
): string {
  const requestUrl = new URL(request.url);
  const params = new URLSearchParams({
    shop,
    exitIframe: confirmationUrl,
  });
  const host = requestUrl.searchParams.get("host");
  if (host) {
    params.set("host", host);
  }
  return `/auth/exit-iframe?${params.toString()}`;
}

export async function createBillingConfirmationUrl(
  admin: AdminApiContext,
  planName: ShopifyBillingPlanName,
  returnUrl: string,
  isTest: boolean,
): Promise<string> {
  const planConfig = shopifyBillingConfig()[planName];
  const lineItems = planConfig.lineItems.map((item) => ({
    plan: {
      appRecurringPricingDetails: {
        interval: item.interval,
        price: {
          amount: item.amount,
          currencyCode: item.currencyCode,
        },
      },
    },
  }));

  const response = await admin.graphql(APP_SUBSCRIPTION_CREATE, {
    variables: {
      name: planName,
      returnUrl,
      test: isTest,
      lineItems,
    },
  });

  const json = (await response.json()) as {
    data?: {
      appSubscriptionCreate?: {
        confirmationUrl?: string | null;
        userErrors?: Array<{ field?: string[] | null; message: string }>;
      };
    };
    errors?: Array<{ message?: string }>;
  };
  const graphqlErrors = Array.isArray(json.errors) ? json.errors : [];

  if (graphqlErrors.length > 0) {
    const message = graphqlErrors
      .map((entry) => entry.message)
      .filter(Boolean)
      .join(" ");
    throw new BillingError({
      message: message || "Shopify billing request failed.",
      errorData: graphqlErrors,
    });
  }

  const payload = json.data?.appSubscriptionCreate;
  const userErrors = payload?.userErrors ?? [];

  if (userErrors.length > 0) {
    throw new BillingError({
      message: userErrors.map((entry) => entry.message).join(" "),
      errorData: userErrors,
    });
  }

  const confirmationUrl = payload?.confirmationUrl;
  if (!confirmationUrl) {
    throw new Error("Shopify did not return a billing confirmation URL.");
  }

  return confirmationUrl;
}

function collectErrorMessages(error: unknown): string[] {
  if (!error) return [];
  if (typeof error === "string") return [error];

  if (typeof error === "object") {
    const record = error as {
      message?: unknown;
      errorData?: unknown;
      errors?: unknown;
    };
    const messages: string[] = [];
    const pushIfString = (value: unknown) => {
      if (typeof value === "string" && value) messages.push(value);
    };
    pushIfString(record.message);

    const pushList = (list: unknown) => {
      if (!Array.isArray(list)) return;
      for (const entry of list) {
        if (typeof entry === "string") {
          pushIfString(entry);
        } else if (entry && typeof entry === "object") {
          pushIfString((entry as { message?: unknown }).message);
        }
      }
    };
    pushList(record.errorData);
    pushList(record.errors);
    return messages;
  }

  return [];
}

export function isManagedPricingBillingError(error: unknown): boolean {
  return collectErrorMessages(error).some((message) =>
    /managed pricing|shopify app pricing/i.test(message),
  );
}

export function formatBillingError(error: unknown): string {
  if (isManagedPricingBillingError(error)) {
    return "This app uses Shopify App Pricing. Open Shopify's plan selection page to manage your subscription.";
  }

  if (error instanceof BillingError) {
    if (Array.isArray(error.errorData) && error.errorData.length > 0) {
      const message = error.errorData
        .map((entry: { message?: string }) => entry.message)
        .filter(Boolean)
        .join(" ");
      if (message) return message;
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to start billing. Please try again.";
}
