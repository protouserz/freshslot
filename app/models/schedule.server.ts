import type { Prisma } from "@prisma/client";
import prisma from "../db.server";
import {
  normalizeStoredPlan,
  type BillingPlan,
} from "../billing.plans";
import { getTierForShopifyPlan } from "../billing.shopify";
import { TEMPLATE_DEFAULTS } from "../constants/schedule.defaults";
import type {
  BookingsByDate,
  CutoffTimes,
  DateOverrides,
  DeliveryScheduleInput,
  FulfillmentType,
  ProductOverride,
  ProductOverrides,
  ScheduleView,
  SerializedSchedule,
  TemplateType,
} from "../types/schedule";
import {
  parseBlackoutDates,
  parseBoolean,
  parseBoundedInt,
  parseCollectionIds,
  parseCutoffTimes,
  parseDateOverrides,
  parseFulfillmentType,
  parseLocationLabel,
  parseOperatingDays,
  parseOptionalText,
  parsePostalCodeMode,
  parsePostalCodes,
  parseProductIds,
  parseStatus,
  parseTemplateType,
  parseTime,
  parseTimezone,
  sanitizeString,
} from "../utils/validation.server";
import { parseDateOverridesText } from "../utils/schedule-text";
import {
  addDaysToIso,
  todayIsoInTimezone,
  weekdayForIso,
} from "../utils/time";
import { invalidateShopProxyCache } from "./proxy-cache.server";

export type { TemplateType };
export { TEMPLATE_DEFAULTS };
export type { ProductOverrides };

const MAX_PRODUCT_OVERRIDES = 500;
const PRODUCT_GID_PATTERN = /^gid:\/\/shopify\/Product\/\d+$/;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type { DeliveryScheduleInput, SerializedSchedule };

function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function parseProductOverrides(value: unknown): ProductOverrides {
  let raw: unknown = value;
  if (typeof value === "string") {
    if (value.trim() === "" || value === "{}") return {};
    try {
      raw = JSON.parse(value);
    } catch {
      throw new Response("Invalid product overrides", { status: 400 });
    }
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > MAX_PRODUCT_OVERRIDES) {
    throw new Response("Too many product overrides selected", { status: 400 });
  }

  const result: ProductOverrides = {};
  for (const [rawKey, valueForProduct] of entries) {
    const key = /^\d+$/.test(rawKey)
      ? `gid://shopify/Product/${rawKey}`
      : rawKey;
    if (!PRODUCT_GID_PATTERN.test(key)) {
      throw new Response("Invalid product override ID format", { status: 400 });
    }
    if (
      !valueForProduct ||
      typeof valueForProduct !== "object" ||
      Array.isArray(valueForProduct)
    ) {
      throw new Response("Invalid product override", { status: 400 });
    }

    const rawOverride = valueForProduct as Record<string, unknown>;
    const override: ProductOverride = {};

    if (rawOverride.prepHours !== undefined && rawOverride.prepHours !== "") {
      const prepHours = Number(rawOverride.prepHours);
      if (!Number.isInteger(prepHours) || prepHours < 1 || prepHours > 720) {
        throw new Response(
          "Product prep time must be an integer between 1 and 720 hours",
          { status: 400 },
        );
      }
      override.prepHours = prepHours;
    }

    if (
      rawOverride.cutoffTime !== undefined &&
      rawOverride.cutoffTime !== null &&
      rawOverride.cutoffTime !== ""
    ) {
      override.cutoffTime = parseTime(
        rawOverride.cutoffTime,
        "product cutoff time",
      );
    }

    if (rawOverride.availableDays !== undefined && rawOverride.availableDays !== null) {
      let daysRaw: unknown = rawOverride.availableDays;
      if (typeof daysRaw === "string") {
        const trimmed = daysRaw.trim();
        if (trimmed === "") {
          daysRaw = [];
        } else if (trimmed.startsWith("[")) {
          try {
            daysRaw = JSON.parse(trimmed);
          } catch {
            throw new Response("Invalid product available days", {
              status: 400,
            });
          }
        } else {
          daysRaw = trimmed.split(",").map((entry) => entry.trim());
        }
      }
      if (!Array.isArray(daysRaw)) {
        throw new Response("Invalid product available days", { status: 400 });
      }
      const parsedDays = daysRaw.map((day) => Number(day));
      if (
        parsedDays.some(
          (day) =>
            !Number.isInteger(day) || day < 0 || day > 6 || Number.isNaN(day),
        )
      ) {
        throw new Response("Invalid product available days", { status: 400 });
      }
      const uniqueDays = [...new Set(parsedDays)].sort((a, b) => a - b);
      if (uniqueDays.length > 0) override.availableDays = uniqueDays;
    }

    if (rawOverride.disabled === true) {
      override.disabled = true;
    }

    if (Object.keys(override).length === 0) {
      throw new Response("Invalid product override", { status: 400 });
    }
    result[key] = override;
  }
  return result;
}

function serializeSchedule(schedule: {
  id: string;
  shop: string;
  title: string;
  status: string;
  templateType: string;
  timezone: string;
  operatingDays: string;
  cutoffTime: string;
  cutoffTimes: string;
  sameDayEnabled: boolean;
  prepHours: number;
  dailyCapacity: number;
  slotCapacity: number;
  slotDurationMin: number;
  slotStartHour: number;
  slotEndHour: number;
  bookingHorizonDays: number;
  fulfillmentType: string;
  locationLabel: string;
  blackoutDates: string;
  dateOverrides: string;
  productIds: string;
  collectionIds: string;
  productOverrides: string;
  postalCodeMode?: string;
  postalCodes?: string;
  postalCodeMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}): SerializedSchedule {
  return {
    id: schedule.id,
    shop: schedule.shop,
    title: schedule.title,
    status: schedule.status === "active" ? "active" : "draft",
    templateType: schedule.templateType as TemplateType,
    timezone: schedule.timezone,
    operatingDays: safeJsonParse<number[]>(schedule.operatingDays, []),
    cutoffTime: schedule.cutoffTime,
    cutoffTimes: safeJsonParse<CutoffTimes>(schedule.cutoffTimes, {}),
    sameDayEnabled: schedule.sameDayEnabled,
    prepHours: schedule.prepHours,
    dailyCapacity: schedule.dailyCapacity,
    slotCapacity: schedule.slotCapacity ?? 0,
    slotDurationMin: schedule.slotDurationMin,
    slotStartHour: schedule.slotStartHour,
    slotEndHour: schedule.slotEndHour,
    bookingHorizonDays: schedule.bookingHorizonDays ?? 21,
    fulfillmentType:
      schedule.fulfillmentType === "pickup"
        ? "pickup"
        : schedule.fulfillmentType === "shipping"
          ? "shipping"
          : "delivery",
    locationLabel: schedule.locationLabel ?? "",
    blackoutDates: safeJsonParse<string[]>(schedule.blackoutDates, []),
    dateOverrides: safeJsonParse<DateOverrides>(schedule.dateOverrides, {}),
    productIds: safeJsonParse<string[]>(schedule.productIds, []),
    collectionIds: safeJsonParse<string[]>(schedule.collectionIds, []),
    productOverrides: safeJsonParse<ProductOverrides>(
      schedule.productOverrides,
      {},
    ),
    postalCodeMode:
      schedule.postalCodeMode === "allow" || schedule.postalCodeMode === "block"
        ? schedule.postalCodeMode
        : "off",
    postalCodes: safeJsonParse<string[]>(schedule.postalCodes ?? "[]", []),
    postalCodeMessage: schedule.postalCodeMessage ?? "",
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
  };
}

function parseBlackoutDatesFromRaw(formData: FormData): string[] {
  if (formData.has("blackoutDatesRaw")) {
    const rawField = formData.get("blackoutDatesRaw");
    if (typeof rawField === "string") {
      return parseBlackoutDates(
        rawField
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      );
    }
  }
  return parseBlackoutDates(formData.get("blackoutDates"));
}

function parseCutoffTimesFromForm(formData: FormData): CutoffTimes {
  let hasFields = false;
  const result: CutoffTimes = {};

  for (let day = 0; day <= 6; day++) {
    const key = `cutoffTime_${day}`;
    if (!formData.has(key)) continue;
    hasFields = true;
    const raw = String(formData.get(key) ?? "").trim();
    if (!raw) continue;
    result[String(day)] = parseTime(raw, `${DAY_NAMES[day]} cutoff time`);
  }

  return hasFields
    ? result
    : parseCutoffTimes(formData.get("cutoffTimes"));
}

function parseDateOverridesFromForm(formData: FormData): DateOverrides {
  if (formData.has("dateOverridesText")) {
    const raw = String(formData.get("dateOverridesText") ?? "");
    const parsed = parseDateOverridesText(raw);
    if (!parsed.ok) {
      throw new Response(parsed.error, { status: 400 });
    }
    return parseDateOverrides(parsed.value);
  }
  return parseDateOverrides(formData.get("dateOverrides"));
}

export function parseScheduleForm(formData: FormData): DeliveryScheduleInput {
  const templateType = parseTemplateType(formData.get("templateType"));
  const defaults = TEMPLATE_DEFAULTS[templateType];

  const operatingDayValues = formData.getAll("operatingDays");
  const operatingDaysInput =
    operatingDayValues.length > 0
      ? operatingDayValues
      : formData.get("operatingDays");

  const slotStartHour = parseBoundedInt(
    formData.get("slotStartHour") ?? defaults.slotStartHour,
    "Slot start hour",
    0,
    23,
  );
  const slotEndHour = parseBoundedInt(
    formData.get("slotEndHour") ?? defaults.slotEndHour,
    "Slot end hour",
    1,
    24,
  );

  if (slotEndHour <= slotStartHour) {
    throw new Response("Slot end hour must be after start hour", {
      status: 400,
    });
  }

  return {
    title: sanitizeString(formData.get("title"), 120),
    status: parseStatus(formData.get("status")),
    templateType,
    timezone: parseTimezone(formData.get("timezone") ?? defaults.timezone),
    operatingDays: parseOperatingDays(operatingDaysInput),
    cutoffTime: parseTime(
      formData.get("cutoffTime") ?? defaults.cutoffTime,
      "cutoff time",
    ),
    cutoffTimes: parseCutoffTimesFromForm(formData),
    sameDayEnabled: parseBoolean(
      formData.get("sameDayEnabled"),
      defaults.sameDayEnabled,
    ),
    prepHours: parseBoundedInt(
      formData.get("prepHours") ?? defaults.prepHours,
      "Prep hours",
      1,
      720,
    ),
    dailyCapacity: parseBoundedInt(
      formData.get("dailyCapacity") ?? defaults.dailyCapacity,
      "Daily capacity",
      1,
      10000,
    ),
    slotCapacity: parseBoundedInt(
      formData.get("slotCapacity") ?? defaults.slotCapacity ?? 0,
      "Per-slot capacity",
      0,
      10000,
    ),
    slotDurationMin: parseBoundedInt(
      formData.get("slotDurationMin") ?? defaults.slotDurationMin,
      "Slot duration",
      15,
      480,
    ),
    slotStartHour,
    slotEndHour,
    bookingHorizonDays: parseBoundedInt(
      formData.get("bookingHorizonDays") ?? defaults.bookingHorizonDays ?? 21,
      "Booking horizon",
      1,
      60,
    ),
    fulfillmentType: parseFulfillmentType(
      formData.get("fulfillmentType") ?? defaults.fulfillmentType,
    ),
    locationLabel: parseLocationLabel(
      formData.get("locationLabel") ?? defaults.locationLabel ?? "",
    ),
    blackoutDates: parseBlackoutDatesFromRaw(formData),
    dateOverrides: parseDateOverridesFromForm(formData),
    productIds: parseProductIds(formData.get("productIds")),
    collectionIds: parseCollectionIds(formData.get("collectionIds")),
    productOverrides: parseProductOverrides(formData.get("productOverrides")),
    postalCodeMode: parsePostalCodeMode(formData.get("postalCodeMode")),
    postalCodes: formData.has("postalCodesRaw")
      ? parsePostalCodes(formData.get("postalCodesRaw"))
      : parsePostalCodes(formData.get("postalCodes")),
    postalCodeMessage: parseOptionalText(
      formData.get("postalCodeMessage") ?? "",
      160,
    ),
  };
}

export function scheduleUsesProFeatures(input: {
  productIds?: string[];
  collectionIds?: string[];
  productOverrides?: ProductOverrides;
}): boolean {
  return (
    (input.productIds?.length ?? 0) > 0 ||
    (input.collectionIds?.length ?? 0) > 0 ||
    Object.keys(input.productOverrides ?? {}).length > 0
  );
}

function scheduleData(input: DeliveryScheduleInput) {
  return {
    title: input.title,
    status: input.status,
    templateType: input.templateType,
    timezone: input.timezone,
    operatingDays: JSON.stringify(input.operatingDays),
    cutoffTime: input.cutoffTime,
    cutoffTimes: JSON.stringify(input.cutoffTimes ?? {}),
    sameDayEnabled: input.sameDayEnabled,
    prepHours: input.prepHours,
    dailyCapacity: input.dailyCapacity,
    slotCapacity: input.slotCapacity ?? 0,
    slotDurationMin: input.slotDurationMin,
    slotStartHour: input.slotStartHour,
    slotEndHour: input.slotEndHour,
    bookingHorizonDays: input.bookingHorizonDays ?? 21,
    fulfillmentType: input.fulfillmentType ?? "delivery",
    locationLabel: input.locationLabel ?? "",
    blackoutDates: JSON.stringify(input.blackoutDates),
    dateOverrides: JSON.stringify(input.dateOverrides ?? {}),
    productIds: JSON.stringify(input.productIds),
    collectionIds: JSON.stringify(input.collectionIds ?? []),
    productOverrides: JSON.stringify(input.productOverrides),
    postalCodeMode: input.postalCodeMode ?? "off",
    postalCodes: JSON.stringify(input.postalCodes ?? []),
    postalCodeMessage: input.postalCodeMessage ?? "",
  };
}

export async function listSchedules(shop: string) {
  const schedules = await prisma.deliverySchedule.findMany({
    where: { shop },
    orderBy: { updatedAt: "desc" },
  });
  return schedules.map(serializeSchedule);
}

export async function listActiveSchedules(shop: string) {
  const schedules = await prisma.deliverySchedule.findMany({
    where: { shop, status: "active" },
    orderBy: { updatedAt: "desc" },
  });
  return schedules.map(serializeSchedule);
}

export async function getSchedule(shop: string, id: string) {
  const schedule = await prisma.deliverySchedule.findFirst({
    where: { shop, id },
  });
  return schedule ? serializeSchedule(schedule) : null;
}

export async function createSchedule(
  shop: string,
  input: DeliveryScheduleInput,
) {
  const schedule = await prisma.deliverySchedule.create({
    data: {
      shop,
      ...scheduleData(input),
    },
  });
  invalidateShopProxyCache(shop);
  return serializeSchedule(schedule);
}

export async function updateSchedule(
  shop: string,
  id: string,
  input: Partial<DeliveryScheduleInput>,
) {
  const existing = await prisma.deliverySchedule.findFirst({
    where: { shop, id },
  });
  if (!existing) {
    throw new Response("Schedule not found", { status: 404 });
  }

  const schedule = await prisma.deliverySchedule.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.templateType !== undefined
        ? { templateType: input.templateType }
        : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.operatingDays !== undefined
        ? { operatingDays: JSON.stringify(input.operatingDays) }
        : {}),
      ...(input.cutoffTime !== undefined ? { cutoffTime: input.cutoffTime } : {}),
      ...(input.cutoffTimes !== undefined
        ? { cutoffTimes: JSON.stringify(input.cutoffTimes) }
        : {}),
      ...(input.sameDayEnabled !== undefined
        ? { sameDayEnabled: input.sameDayEnabled }
        : {}),
      ...(input.prepHours !== undefined ? { prepHours: input.prepHours } : {}),
      ...(input.dailyCapacity !== undefined
        ? { dailyCapacity: input.dailyCapacity }
        : {}),
      ...(input.slotCapacity !== undefined
        ? { slotCapacity: input.slotCapacity }
        : {}),
      ...(input.slotDurationMin !== undefined
        ? { slotDurationMin: input.slotDurationMin }
        : {}),
      ...(input.slotStartHour !== undefined
        ? { slotStartHour: input.slotStartHour }
        : {}),
      ...(input.slotEndHour !== undefined
        ? { slotEndHour: input.slotEndHour }
        : {}),
      ...(input.bookingHorizonDays !== undefined
        ? { bookingHorizonDays: input.bookingHorizonDays }
        : {}),
      ...(input.fulfillmentType !== undefined
        ? { fulfillmentType: input.fulfillmentType }
        : {}),
      ...(input.locationLabel !== undefined
        ? { locationLabel: input.locationLabel }
        : {}),
      ...(input.blackoutDates !== undefined
        ? { blackoutDates: JSON.stringify(input.blackoutDates) }
        : {}),
      ...(input.dateOverrides !== undefined
        ? { dateOverrides: JSON.stringify(input.dateOverrides) }
        : {}),
      ...(input.productIds !== undefined
        ? { productIds: JSON.stringify(input.productIds) }
        : {}),
      ...(input.collectionIds !== undefined
        ? { collectionIds: JSON.stringify(input.collectionIds) }
        : {}),
      ...(input.productOverrides !== undefined
        ? { productOverrides: JSON.stringify(input.productOverrides) }
        : {}),
      ...(input.postalCodeMode !== undefined
        ? { postalCodeMode: input.postalCodeMode }
        : {}),
      ...(input.postalCodes !== undefined
        ? { postalCodes: JSON.stringify(input.postalCodes) }
        : {}),
      ...(input.postalCodeMessage !== undefined
        ? { postalCodeMessage: input.postalCodeMessage }
        : {}),
    },
  });
  invalidateShopProxyCache(shop);
  return serializeSchedule(schedule);
}

export async function deleteSchedule(shop: string, id: string) {
  const existing = await prisma.deliverySchedule.findFirst({
    where: { shop, id },
  });
  if (!existing) {
    throw new Response("Schedule not found", { status: 404 });
  }
  await prisma.deliverySchedule.delete({ where: { id } });
  invalidateShopProxyCache(shop);
}

/** Prefer a schedule that applies to every product. */
export function selectPrimarySchedule(
  schedules: SerializedSchedule[],
): SerializedSchedule | null {
  if (schedules.length === 0) return null;
  const global = schedules.find(
    (schedule) =>
      schedule.productIds.length === 0 && schedule.collectionIds.length === 0,
  );
  return global ?? schedules[0];
}

export async function getPrimaryActiveSchedule(shop: string) {
  const schedules = await listActiveSchedules(shop);
  return selectPrimarySchedule(schedules);
}

export type ScheduleTargetingInput = {
  productId?: string | null;
  collectionIds?: string[] | null;
  mode?: FulfillmentType | "auto";
};

/**
 * Rank active schedules for a product: product target (2) beats collection
 * target (1) beats a global schedule (0). Unrelated targeted schedules are
 * excluded. Ties prefer the most recently updated schedule.
 */
export function rankSchedulesForProduct(
  schedules: SerializedSchedule[],
  productId: string,
  collectionIds: string[] = [],
  mode: FulfillmentType | "auto" = "auto",
): SerializedSchedule[] {
  const collectionSet = new Set(collectionIds);

  return schedules
    .filter(
      (schedule) =>
        mode === "auto" || schedule.fulfillmentType === mode,
    )
    .map((schedule) => {
      let specificity = 0;
      if (
        schedule.productIds.length > 0 ||
        schedule.collectionIds.length > 0
      ) {
        if (schedule.productIds.includes(productId)) {
          specificity = 2;
        } else if (
          schedule.collectionIds.some((id) => collectionSet.has(id))
        ) {
          specificity = 1;
        } else {
          specificity = -1;
        }
      }
      return { schedule, specificity };
    })
    .filter((entry) => entry.specificity >= 0)
    .sort(
      (a, b) =>
        b.specificity - a.specificity ||
        b.schedule.updatedAt.getTime() - a.schedule.updatedAt.getTime(),
    )
    .map((entry) => entry.schedule);
}

export async function getActiveSchedulesForProduct(
  shop: string,
  productId: string,
  options: {
    collectionIds?: string[] | null;
    mode?: FulfillmentType | "auto";
  } = {},
) {
  const schedules = await listActiveSchedules(shop);
  return rankSchedulesForProduct(
    schedules,
    productId,
    options.collectionIds ?? [],
    options.mode ?? "auto",
  );
}

/**
 * Cart pages do not know which product is being scheduled. Prefer global
 * schedules; fall back to the most recently updated active schedule.
 */
export function rankSchedulesForCart(
  schedules: SerializedSchedule[],
  mode: FulfillmentType | "auto" = "auto",
): SerializedSchedule[] {
  const filtered = schedules.filter(
    (schedule) => mode === "auto" || schedule.fulfillmentType === mode,
  );
  const global = filtered.filter(
    (schedule) =>
      schedule.productIds.length === 0 && schedule.collectionIds.length === 0,
  );
  return global.length > 0 ? global : filtered;
}

export async function getActiveSchedulesForCart(
  shop: string,
  mode: FulfillmentType | "auto" = "auto",
) {
  return rankSchedulesForCart(await listActiveSchedules(shop), mode);
}

export async function ensureShopSettings(shop: string) {
  await prisma.shopSettings.upsert({
    where: { shop },
    create: { shop },
    update: {},
  });
}

export async function getShopSettings(shop: string) {
  await ensureShopSettings(shop);
  return prisma.shopSettings.findUniqueOrThrow({ where: { shop } });
}

export async function setShopBillingPlan(shop: string, plan: string) {
  await ensureShopSettings(shop);
  const normalized = normalizeStoredPlan(plan);
  const settings = await prisma.shopSettings.update({
    where: { shop },
    data: { billingPlan: normalized },
  });
  invalidateShopProxyCache(shop);
  return settings;
}

export async function setPendingBillingPlan(shop: string, plan: BillingPlan | "") {
  await ensureShopSettings(shop);
  return prisma.shopSettings.update({
    where: { shop },
    data: { pendingBillingPlan: plan },
  });
}

export async function clearPendingBillingPlan(shop: string) {
  return setPendingBillingPlan(shop, "");
}

export async function setShopPause(
  shop: string,
  untilIso: string,
  message: string,
) {
  await ensureShopSettings(shop);
  const settings = await prisma.shopSettings.update({
    where: { shop },
    data: { pauseOrdersUntil: untilIso, pauseMessage: message },
  });
  invalidateShopProxyCache(shop);
  return settings;
}

export async function resumeShopOrders(shop: string) {
  await ensureShopSettings(shop);
  const settings = await prisma.shopSettings.update({
    where: { shop },
    data: { pauseOrdersUntil: "", pauseMessage: "" },
  });
  invalidateShopProxyCache(shop);
  return settings;
}

export function resolvePendingBillingPlan(
  pendingBillingPlan: string,
): BillingPlan | null {
  return pendingBillingPlan === "pro" ? "pro" : null;
}

/**
 * Any active app subscription (including Shopify App Pricing / legacy tiers)
 * grants Pro. Otherwise keep the stored plan; cancellation is applied by the
 * app_subscriptions/update webhook or the cancel action.
 */
export function resolveBillingPlan(
  storedPlan: string,
  activeSubscriptionNames: string[],
): BillingPlan {
  if (activeSubscriptionNames.length > 0) {
    for (const name of activeSubscriptionNames) {
      if (getTierForShopifyPlan(name)) return "pro";
    }
    // Managed pricing subscriptions may not match local plan names.
    return "pro";
  }
  return normalizeStoredPlan(storedPlan);
}

export async function setShopDismissedSetup(shop: string, dismissed = true) {
  await ensureShopSettings(shop);
  return prisma.shopSettings.update({
    where: { shop },
    data: { dismissedSetup: dismissed },
  });
}

export async function claimReviewPrompt(shop: string): Promise<boolean> {
  await ensureShopSettings(shop);
  const result = await prisma.shopSettings.updateMany({
    where: { shop, reviewPrompted: false },
    data: { reviewPrompted: true },
  });
  return result.count > 0;
}

export async function getShopStats(shop: string) {
  const primary = await getPrimaryActiveSchedule(shop);
  const today = todayIsoInTimezone(
    new Date(),
    primary?.timezone ?? "UTC",
  );
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [totalSchedules, activeSchedules, settings, todayOrders, monthOrders] =
    await Promise.all([
      prisma.deliverySchedule.count({ where: { shop } }),
      prisma.deliverySchedule.count({ where: { shop, status: "active" } }),
      getShopSettings(shop),
      prisma.scheduledOrder.count({
        where: { shop, deliveryDate: today, status: { not: "cancelled" } },
      }),
      prisma.scheduledOrder.count({
        where: {
          shop,
          createdAt: { gte: monthStart },
          status: { not: "cancelled" },
        },
      }),
    ]);

  return {
    totalSchedules,
    activeSchedules,
    totalOrdersScheduled: settings.totalOrdersScheduled,
    monthOrders,
    todayOrders,
  };
}

export async function getTodayOrderCount(shop: string) {
  const primary = await getPrimaryActiveSchedule(shop);
  const today = todayIsoInTimezone(new Date(), primary?.timezone ?? "UTC");
  return prisma.scheduledOrder.count({
    where: { shop, deliveryDate: today, status: { not: "cancelled" } },
  });
}

export async function getCapacityByDate(
  shop: string,
  scheduleId: string,
  deliveryDate: string,
) {
  return prisma.scheduledOrder.count({
    where: {
      shop,
      scheduleId,
      deliveryDate,
      status: { not: "cancelled" },
    },
  });
}

export async function getBookingsForRange(
  shop: string,
  scheduleId: string,
  startDate: string,
  endDate: string,
): Promise<BookingsByDate> {
  const rows = await prisma.scheduledOrder.findMany({
    where: {
      shop,
      scheduleId,
      deliveryDate: { gte: startDate, lte: endDate },
      status: { not: "cancelled" },
    },
    select: { deliveryDate: true, deliverySlot: true },
  });

  const result: BookingsByDate = {};
  for (const row of rows) {
    const snapshot = (result[row.deliveryDate] ??= { total: 0, bySlot: {} });
    snapshot.total += 1;
    if (row.deliverySlot) {
      snapshot.bySlot[row.deliverySlot] =
        (snapshot.bySlot[row.deliverySlot] ?? 0) + 1;
    }
  }
  return result;
}

export type ScheduledOrderInput = {
  shop: string;
  scheduleId: string;
  orderId: string;
  deliveryDate: string;
  deliverySlot?: string | null;
  orderName?: string;
  customerName?: string;
  totalPrice?: string;
  currencyCode?: string;
  lineItemsSummary?: string;
  fulfillmentType?: FulfillmentType;
};

export async function recordScheduledOrder(input: ScheduledOrderInput) {
  const schedule = await prisma.deliverySchedule.findFirst({
    where: { shop: input.shop, id: input.scheduleId },
    select: { id: true },
  });
  if (!schedule) return null;

  const existing = await prisma.scheduledOrder.findUnique({
    where: { shop_orderId: { shop: input.shop, orderId: input.orderId } },
  });
  if (existing) return existing;

  await ensureShopSettings(input.shop);

  try {
    const [order] = await prisma.$transaction([
      prisma.scheduledOrder.create({
        data: {
          shop: input.shop,
          scheduleId: input.scheduleId,
          orderId: input.orderId,
          orderName: input.orderName ?? "",
          customerName: input.customerName ?? "",
          totalPrice: input.totalPrice ?? "",
          currencyCode: input.currencyCode ?? "",
          lineItemsSummary: input.lineItemsSummary ?? "",
          fulfillmentType:
            input.fulfillmentType === "pickup"
              ? "pickup"
              : input.fulfillmentType === "shipping"
                ? "shipping"
                : "delivery",
          status: "scheduled",
          deliveryDate: input.deliveryDate,
          deliverySlot: input.deliverySlot ?? null,
        },
      }),
      prisma.shopSettings.update({
        where: { shop: input.shop },
        data: { totalOrdersScheduled: { increment: 1 } },
      }),
    ]);
    invalidateShopProxyCache(input.shop);
    return order;
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return prisma.scheduledOrder.findUnique({
        where: { shop_orderId: { shop: input.shop, orderId: input.orderId } },
      });
    }
    throw error;
  }
}

export async function listScheduledOrders(
  shop: string,
  options: {
    view?: ScheduleView;
    today?: string;
    query?: string;
    limit?: number;
  } = {},
) {
  const primary = await getPrimaryActiveSchedule(shop);
  const today =
    options.today ?? todayIsoInTimezone(new Date(), primary?.timezone ?? "UTC");
  const view = options.view ?? "all";

  const where: Prisma.ScheduledOrderWhereInput = { shop };
  if (view === "cancelled") {
    where.status = "cancelled";
  } else {
    where.status = { not: "cancelled" };
    if (view === "today") where.deliveryDate = today;
    if (view === "upcoming") where.deliveryDate = { gte: today };
  }

  const rows = await prisma.scheduledOrder.findMany({
    where,
    orderBy:
      view === "upcoming" || view === "today"
        ? [{ deliveryDate: "asc" }, { deliverySlot: "asc" }, { createdAt: "asc" }]
        : [{ deliveryDate: "desc" }, { deliverySlot: "desc" }, { createdAt: "desc" }],
    take: Math.min(options.limit ?? 500, 1000),
  });

  const query = options.query?.trim().toLowerCase();
  if (!query) return rows;

  return rows.filter((row) =>
    [row.orderName, row.customerName, row.deliverySlot, row.lineItemsSummary]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(query)),
  );
}

export async function getOrdersInRange(
  shop: string,
  startDate: string,
  endDate: string,
) {
  return prisma.scheduledOrder.findMany({
    where: {
      shop,
      deliveryDate: { gte: startDate, lte: endDate },
      status: { not: "cancelled" },
    },
    orderBy: [
      { deliveryDate: "asc" },
      { deliverySlot: "asc" },
      { createdAt: "asc" },
    ],
    take: 1000,
  });
}

export async function getOrdersForDate(shop: string, deliveryDate: string) {
  return prisma.scheduledOrder.findMany({
    where: { shop, deliveryDate, status: { not: "cancelled" } },
    orderBy: [{ deliverySlot: "asc" }, { createdAt: "asc" }],
  });
}

export async function updateScheduledOrderStatus(
  shop: string,
  id: string,
  status: "scheduled" | "cancelled",
): Promise<boolean> {
  const result = await prisma.scheduledOrder.updateMany({
    where: { shop, id },
    data: { status },
  });
  if (result.count > 0) invalidateShopProxyCache(shop);
  return result.count > 0;
}

export async function cancelOrderByShopifyId(
  shop: string,
  orderId: string,
): Promise<boolean> {
  const result = await prisma.scheduledOrder.updateMany({
    where: { shop, orderId, status: { not: "cancelled" } },
    data: { status: "cancelled" },
  });
  if (result.count > 0) invalidateShopProxyCache(shop);
  return result.count > 0;
}

export async function cleanupShopData(shop: string) {
  await prisma.$transaction([
    prisma.scheduledOrder.deleteMany({ where: { shop } }),
    prisma.deliverySchedule.deleteMany({ where: { shop } }),
    prisma.shopSettings.deleteMany({ where: { shop } }),
  ]);
  invalidateShopProxyCache(shop);
}

export type CapacityDay = {
  date: string;
  booked: number;
  capacity: number;
  remaining: number;
  isOpen: boolean;
  note?: string;
};

export async function getUpcomingCapacity(
  shop: string,
  days = 7,
): Promise<CapacityDay[]> {
  const primary = await getPrimaryActiveSchedule(shop);
  const now = new Date();
  const timezone = primary?.timezone ?? "UTC";
  const startIso = todayIsoInTimezone(now, timezone);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(addDaysToIso(startIso, i));
  }

  if (!primary) {
    return dates.map((date) => ({
      date,
      booked: 0,
      capacity: 0,
      remaining: 0,
      isOpen: false,
    }));
  }

  const counts = await prisma.scheduledOrder.groupBy({
    by: ["deliveryDate"],
    where: {
      shop,
      scheduleId: primary.id,
      deliveryDate: { in: dates },
      status: { not: "cancelled" },
    },
    _count: { _all: true },
  });
  const countMap = new Map(
    counts.map((row) => [row.deliveryDate, row._count._all]),
  );
  const operatingSet = new Set(primary.operatingDays);
  const blackoutSet = new Set(primary.blackoutDates);

  return dates.map((date) => {
    const override = primary.dateOverrides[date];
    const weekday = weekdayForIso(date);
    const closedByOverride = override?.closed === true;
    const openOverride = Boolean(override) && !closedByOverride;
    const isOpen =
      !closedByOverride &&
      (openOverride ||
        (operatingSet.has(weekday) && !blackoutSet.has(date)));
    const capacity = isOpen
      ? (override?.capacity ?? primary.dailyCapacity)
      : 0;
    const booked = isOpen ? (countMap.get(date) ?? 0) : 0;
    return {
      date,
      booked,
      capacity,
      remaining: Math.max(0, capacity - booked),
      isOpen,
      ...(override?.note ? { note: override.note } : {}),
    };
  });
}
