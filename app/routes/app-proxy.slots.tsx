import type { LoaderFunctionArgs } from "react-router";
import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { authenticate, unauthenticated } from "../shopify.server";
import { isProPlan } from "../billing.plans";
import {
  getShopSettings,
  listActiveSchedules,
  rankSchedulesForCart,
  rankSchedulesForProduct,
  selectPrimarySchedule,
} from "../models/schedule.server";
import {
  computeAvailableSlots,
  isProductSchedulingDisabled,
} from "../models/slots.server";
import { getProductCollectionIds } from "../models/product-collections.server";
import {
  PROXY_CACHE_CONTROL,
  proxyShopPrefix,
  readProxyCache,
  writeProxyCache,
} from "../models/proxy-cache.server";
import { toProductGid } from "../utils/resources";
import { todayIsoInTimezone } from "../utils/time";
import {
  DEFAULT_POSTAL_BLOCKED,
  DEFAULT_POSTAL_PROMPT,
  isPostalCodeAllowed,
  normalizePostalCode,
} from "../utils/postal-code";
import {
  DEFAULT_PAUSE_MESSAGE,
  isShopPaused,
} from "../utils/shop-pause";
import type { FulfillmentType } from "../types/schedule";

const SHOP_PATTERN = /^[\w-]+\.myshopify\.com$/;
const MAX_HORIZON = 60;

function jsonResponse(
  body: string,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function uncachedJson(body: string, status = 200): Response {
  return jsonResponse(body, status, { "Cache-Control": "no-store" });
}

function cachedJson(body: string, cacheState: "HIT" | "MISS"): Response {
  return jsonResponse(body, 200, {
    "Cache-Control": PROXY_CACHE_CONTROL,
    Vary: "Cookie",
    "X-FreshSlot-Cache": cacheState,
  });
}

async function resolveAdmin(
  shop: string,
  proxyAdmin: AdminApiContext | null,
): Promise<AdminApiContext | null> {
  if (proxyAdmin) return proxyAdmin;
  try {
    const { admin } = await unauthenticated.admin(shop);
    return admin;
  } catch {
    return null;
  }
}

function parseMode(value: string | null): FulfillmentType | "auto" | null {
  if (value === null || value === "" || value === "auto") return "auto";
  if (value === "delivery" || value === "pickup" || value === "shipping") {
    return value;
  }
  return null;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  let shop: string | null = null;
  let proxyAdmin: AdminApiContext | null = null;

  try {
    const proxy = await authenticate.public.appProxy(request);
    shop = proxy.session?.shop ?? null;
    proxyAdmin = (proxy as { admin?: AdminApiContext }).admin ?? null;
  } catch {
    if (process.env.NODE_ENV === "production") {
      return uncachedJson(
        JSON.stringify({ days: [], error: "unauthorized" }),
        401,
      );
    }
  }

  // Never trust ?shop= in production — only signed app-proxy requests count.
  if (!shop && process.env.NODE_ENV !== "production") {
    shop = url.searchParams.get("shop");
  }

  if (!shop || !SHOP_PATTERN.test(shop)) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "missing shop" }),
      400,
    );
  }

  const productIdParam = url.searchParams.get("product_id");
  if (productIdParam && productIdParam.length > 80) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "invalid product_id" }),
      400,
    );
  }
  const productId = productIdParam ? toProductGid(productIdParam) : null;
  if (productIdParam && !productId) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "invalid product_id" }),
      400,
    );
  }

  const mode = parseMode(url.searchParams.get("mode"));
  if (!mode) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "invalid mode" }),
      400,
    );
  }

  let horizon: number | undefined;
  const horizonParam = url.searchParams.get("horizon");
  if (horizonParam !== null && horizonParam !== "") {
    const parsed = Number(horizonParam);
    if (!Number.isFinite(parsed)) {
      return uncachedJson(
        JSON.stringify({ days: [], error: "invalid horizon" }),
        400,
      );
    }
    horizon = Math.min(MAX_HORIZON, Math.max(1, Math.trunc(parsed)));
  }

  const postcodeParam = url.searchParams.get("postcode");
  if (postcodeParam && postcodeParam.length > 24) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "invalid postcode" }),
      400,
    );
  }
  const postcode = postcodeParam ? normalizePostalCode(postcodeParam) : "";
  if (postcodeParam && postcodeParam.trim() && !postcode) {
    return uncachedJson(
      JSON.stringify({ days: [], error: "invalid postcode" }),
      400,
    );
  }

  const probe = url.searchParams.get("probe") === "1";
  const cacheKey = `${proxyShopPrefix(shop)}${productId ?? "any"}:${mode}:${
    horizon ?? "default"
  }:${postcode || "anypc"}:${probe ? "probe" : "slots"}`;

  const cached = readProxyCache(cacheKey);
  if (cached) {
    return cachedJson(cached, "HIT");
  }

  try {
    const settings = await getShopSettings(shop);
    const activeSchedules = await listActiveSchedules(shop);
    let pool = activeSchedules;

    // Free plan serves one primary schedule even if legacy data has extras.
    if (!isProPlan(settings.billingPlan)) {
      const primary = selectPrimarySchedule(activeSchedules);
      pool = primary ? [primary] : [];
    }

    let schedule = null;
    if (productId) {
      const modePool = pool.filter(
        (candidate) => mode === "auto" || candidate.fulfillmentType === mode,
      );
      const needsCollections = modePool.some(
        (candidate) => candidate.collectionIds.length > 0,
      );
      let collectionIds: string[] = [];
      if (needsCollections) {
        const admin = await resolveAdmin(shop, proxyAdmin);
        collectionIds = await getProductCollectionIds(admin, shop, productId);
      }
      schedule =
        rankSchedulesForProduct(modePool, productId, collectionIds)[0] ?? null;
    } else {
      schedule = rankSchedulesForCart(pool, mode)[0] ?? null;
    }

    let body: string;
    if (!schedule) {
      body = JSON.stringify({
        scheduleId: null,
        days: [],
        schedule: null,
        earliestDate: null,
        todayCutoffAt: null,
        generatedAt: new Date().toISOString(),
      });
    } else if (probe) {
      body = JSON.stringify({
        hasSchedule: true,
        scheduleId: schedule.id,
        fulfillmentType: schedule.fulfillmentType,
        locationLabel: schedule.locationLabel,
      });
    } else {
      const now = new Date();
      const todayIso = todayIsoInTimezone(now, schedule.timezone);
      const baseMeta = {
        scheduleId: schedule.id,
        scheduleTitle: schedule.title,
        timezone: schedule.timezone,
        cutoffTime: schedule.cutoffTime,
        fulfillmentType: schedule.fulfillmentType,
        locationLabel: schedule.locationLabel,
        today: todayIso,
        earliestDate: null,
        todayCutoffAt: null,
        generatedAt: now.toISOString(),
        days: [],
      };

      if (isShopPaused(settings, todayIso)) {
        body = JSON.stringify({
          ...baseMeta,
          paused: true,
          pauseMessage: settings.pauseMessage || DEFAULT_PAUSE_MESSAGE,
          pausedUntil: settings.pauseOrdersUntil,
        });
      } else if (isProductSchedulingDisabled(schedule, productId)) {
        body = JSON.stringify({ ...baseMeta, disabled: true });
      } else if (
        schedule.postalCodeMode !== "off" &&
        !postcode
      ) {
        body = JSON.stringify({
          ...baseMeta,
          postalCodeRequired: true,
          postalCodeBlocked: false,
          postalCodeMessage:
            schedule.postalCodeMessage || DEFAULT_POSTAL_PROMPT,
        });
      } else if (
        schedule.postalCodeMode !== "off" &&
        !isPostalCodeAllowed(
          schedule.postalCodeMode,
          schedule.postalCodes,
          postcode,
        )
      ) {
        body = JSON.stringify({
          ...baseMeta,
          postalCodeRequired: true,
          postalCodeBlocked: true,
          postalCodeMessage:
            schedule.postalCodeMessage || DEFAULT_POSTAL_BLOCKED,
        });
      } else {
        const slots = await computeAvailableSlots(shop, schedule, {
          productId,
          horizonDays: horizon,
        });
        body = JSON.stringify({
          ...slots,
          ...(schedule.postalCodeMode !== "off"
            ? { postalCodeRequired: true, postalCodeBlocked: false }
            : {}),
        });
      }
    }

    writeProxyCache(cacheKey, body);
    return cachedJson(body, "MISS");
  } catch (error) {
    console.error(`Failed to compute FreshSlot availability for ${shop}:`, error);
    return uncachedJson(
      JSON.stringify({ days: [], error: "server_error" }),
      500,
    );
  }
};
