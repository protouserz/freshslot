import type { ReactNode } from "react";
import { SButton } from "./polaris";

export const THEME_WIDGET_BLOCK_HANDLE = "delivery-picker";

/** Opens a Shopify admin page in the top-level admin chrome (not the app iframe). */
export function AdminDeepLinkButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "tertiary";
}) {
  const shopifyUrl = toShopifyAdminProtocol(href);

  return (
    <SButton href={shopifyUrl} target="_top" variant={variant}>
      {children}
    </SButton>
  );
}

/**
 * Prefer shopify://admin/... so App Bridge navigates inside admin.
 * Falls back to https://admin.shopify.com/... with target=_top.
 */
export function toShopifyAdminProtocol(url: string): string {
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname === "admin.shopify.com" &&
      parsed.pathname.startsWith("/store/")
    ) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const rest = parts.slice(2).join("/");
      const search = parsed.search || "";
      return `shopify://admin/${rest}${search}`;
    }
  } catch {
    // ignore
  }
  return url;
}

export function themeEditorUrl(shop: string, template?: string): string {
  const storeHandle = shop.replace(/\.myshopify\.com$/i, "");
  const templateParam = template ? `&template=${template}` : "";
  return `https://admin.shopify.com/store/${storeHandle}/themes/current/editor?context=apps${templateParam}`;
}

export function themeWidgetActivateUrl(
  shop: string,
  apiKey: string,
  template: "product" | "cart" = "product",
): string {
  const storeHandle = shop.replace(/\.myshopify\.com$/i, "");
  return `https://admin.shopify.com/store/${storeHandle}/themes/current/editor?context=apps&template=${template}&activateAppId=${apiKey}/${THEME_WIDGET_BLOCK_HANDLE}`;
}

export function ExternalLinkButton({
  href,
  children,
  variant = "secondary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "tertiary";
}) {
  return (
    <SButton href={href} target="_blank" variant={variant}>
      {children}
    </SButton>
  );
}
