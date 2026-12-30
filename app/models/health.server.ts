import { PLAN_SCHEDULE_LIMITS } from "../billing.plans";
import { getShopSettings, listSchedules } from "./schedule.server";
import { isShopPaused } from "../utils/shop-pause";
import { todayIsoInTimezone } from "../utils/time";

export type HealthStatus = "ok" | "warning" | "critical";

export type HealthCheck = {
  id: string;
  label: string;
  message: string;
  status: HealthStatus;
  fix?: {
    href?: string;
    external?: boolean;
  };
};

export type ShopHealth = {
  overall: HealthStatus;
  checks: HealthCheck[];
};

export async function getShopHealth(shop: string): Promise<ShopHealth> {
  const checks: HealthCheck[] = [];
  const [schedules, settings] = await Promise.all([
    listSchedules(shop),
    getShopSettings(shop),
  ]);
  const activeSchedules = schedules.filter((s) => s.status === "active");
  const todayIso = todayIsoInTimezone(
    new Date(),
    schedules[0]?.timezone ?? "UTC",
  );

  if (isShopPaused(settings, todayIso)) {
    checks.push({
      id: "orders-paused",
      label: "Order intake",
      message: `New orders are paused until ${settings.pauseOrdersUntil}. Resume from the dashboard when you are ready.`,
      status: "warning",
      fix: { href: "/app" },
    });
  }

  if (schedules.length === 0) {
    checks.push({
      id: "no-schedules",
      label: "Delivery schedule",
      message: "No delivery schedules configured yet.",
      status: "warning",
      fix: { href: "/app/schedules/new" },
    });
  } else if (activeSchedules.length === 0) {
    checks.push({
      id: "no-active",
      label: "Active schedule",
      message: "You have schedules but none are active.",
      status: "critical",
      fix: { href: "/app/schedules" },
    });
  } else {
    checks.push({
      id: "active-schedule",
      label: "Active schedule",
      message: `${activeSchedules.length} active schedule(s) running.`,
      status: "ok",
      fix: { href: "/app/schedules" },
    });
  }

  if (activeSchedules.length > PLAN_SCHEDULE_LIMITS.free) {
    checks.push({
      id: "plan-schedule-limit",
      label: "Plan schedule limit",
      message:
        "The Free plan serves 1 active schedule. Draft extras or upgrade to Pro to run all of them.",
      status: "warning",
      fix: { href: "/app/billing" },
    });
  }

  const appUrl = (process.env.SHOPIFY_APP_URL || "").trim();
  let appUrlIsPublic = false;
  try {
    const parsed = new URL(appUrl);
    appUrlIsPublic =
      parsed.protocol === "https:" &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1" &&
      !parsed.hostname.endsWith("example.com");
  } catch {
    appUrlIsPublic = false;
  }

  if (appUrlIsPublic) {
    checks.push({
      id: "app-proxy",
      label: "Storefront API",
      message: "App proxy is configured at /apps/freshslot/slots.",
      status: "ok",
    });
  } else {
    checks.push({
      id: "app-proxy",
      label: "Storefront API",
      message:
        "Set SHOPIFY_APP_URL to your public HTTPS app URL and deploy so /apps/freshslot/slots can serve slots.",
      status: "warning",
    });
  }

  const overall: HealthStatus = checks.some((c) => c.status === "critical")
    ? "critical"
    : checks.some((c) => c.status === "warning")
      ? "warning"
      : "ok";

  return { overall, checks };
}
