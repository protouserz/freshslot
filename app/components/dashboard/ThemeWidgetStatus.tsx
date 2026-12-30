import { useEffect, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  AdminDeepLinkButton,
  ExternalLinkButton,
  themeWidgetActivateUrl,
} from "../AdminLink";
import type { PreviewProduct } from "../../utils/resources";
import styles from "./dashboard.module.css";

type BlockStatus =
  | "loading"
  | "active"
  | "available"
  | "unavailable"
  | "unknown";

type ThemeExtensionActivation = {
  handle?: string;
  name?: string;
  status?: "active" | "available" | "unavailable";
};

type AppExtension = {
  type?: string;
  handle?: string;
  name?: string;
  activations?: ThemeExtensionActivation[];
};

type AppExtensionsHost = {
  app?: {
    extensions?: () => Promise<AppExtension[]>;
  };
};

const BLOCK_HANDLES = ["delivery-picker", "freshslot-widget"];

async function loadThemeExtensions(
  shopify: ReturnType<typeof useAppBridge>,
): Promise<AppExtension[]> {
  const fromBridge = (shopify as unknown as AppExtensionsHost).app;
  if (fromBridge?.extensions) {
    return fromBridge.extensions();
  }

  const fromWindow = (window as Window & { shopify?: AppExtensionsHost })
    .shopify?.app;
  if (fromWindow?.extensions) {
    return fromWindow.extensions();
  }

  return [];
}

function pickPrimaryBlock(activations: ThemeExtensionActivation[]) {
  const matching = activations.filter((activation) =>
    BLOCK_HANDLES.includes(activation.handle ?? ""),
  );
  return (
    matching.find((activation) => activation.status === "active") ??
    matching.find((activation) => activation.status === "available") ??
    matching[0] ??
    null
  );
}

export function ThemeWidgetStatus({
  shop,
  apiKey,
  themeEditorUrl,
  previewProduct,
}: {
  shop: string;
  apiKey: string;
  themeEditorUrl: string;
  previewProduct?: PreviewProduct | null;
}) {
  const shopify = useAppBridge();
  const [status, setStatus] = useState<BlockStatus>("loading");
  const [blockName, setBlockName] = useState("FreshSlot delivery picker");

  useEffect(() => {
    let cancelled = false;

    async function loadExtensionStatus() {
      try {
        const extensions = await loadThemeExtensions(shopify);
        const themeExtension = extensions.find(
          (extension) =>
            extension.type === "theme_app_extension" ||
            extension.type === "theme",
        );
        const block = pickPrimaryBlock(themeExtension?.activations ?? []);
        if (cancelled) return;

        if (!block) {
          setStatus("unknown");
          return;
        }
        setBlockName(block.name ?? "FreshSlot delivery picker");
        setStatus(block.status ?? "unknown");
      } catch {
        if (!cancelled) setStatus("unknown");
      }
    }

    void loadExtensionStatus();
    return () => {
      cancelled = true;
    };
  }, [shopify]);

  const isActive = status === "active";
  const activateUrl = themeWidgetActivateUrl(shop, apiKey, "product");

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeaderRow}>
        <div>
          <h2 className={styles.panelTitle}>Theme widget</h2>
          <p className={styles.healthCheckMessage}>
            {status === "loading"
              ? "Checking your theme for the delivery picker block…"
              : isActive
                ? `${blockName} is active on your storefront theme.`
                : status === "available"
                  ? `${blockName} is available in the theme editor — add it to a product or cart template.`
                  : status === "unavailable"
                    ? `${blockName} is not available on the current theme.`
                    : `Open the theme editor to add ${blockName} to a product or cart template.`}
          </p>
        </div>
        <span
          className={
            isActive
              ? styles.statusPillOk
              : status === "loading"
                ? styles.statusPillNeutral
                : styles.statusPillWarn
          }
        >
          {status === "loading"
            ? "Checking"
            : isActive
              ? "Active"
              : status === "available"
                ? "Available"
                : "Not detected"}
        </span>
      </div>
      <div className={styles.panelActions}>
        <AdminDeepLinkButton href={themeEditorUrl} variant={isActive ? "secondary" : "primary"}>
          Open theme editor
        </AdminDeepLinkButton>
        {!isActive && apiKey ? (
          <AdminDeepLinkButton href={activateUrl} variant="secondary">
            Add to product template
          </AdminDeepLinkButton>
        ) : null}
        {previewProduct?.url ? (
          <ExternalLinkButton href={previewProduct.url}>
            Preview storefront
          </ExternalLinkButton>
        ) : null}
      </div>
    </div>
  );
}
