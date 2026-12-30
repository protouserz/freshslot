import type {
  BookingsByDate,
  FulfillmentType,
  SerializedSchedule,
} from "../types/schedule";
import { getBookingsForRange } from "./schedule.server";
import {
  isValidDeliveryDate,
  isValidSlotLabel,
} from "../utils/validation.server";
import {
  addDaysToIso,
  formatDayLabel,
  formatSlotRange,
  getZonedParts,
  localDateTimeToUtcMs,
  parseCutoffMinutes,
  toIsoDate,
  weekdayForIso,
} from "../utils/time";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_HORIZON_DAYS = 60;

export type TimeSlot = {
  label: string;
  value: string;
  available: boolean;
  remaining?: number;
};

export type AvailableDay = {
  date: string;
  label: string;
  slots: TimeSlot[];
  remainingCapacity: number;
  capacity: number;
  cutoffTime: string;
  note?: string;
};

export type SlotsResponse = {
  scheduleId: string;
  scheduleTitle: string;
  timezone: string;
  cutoffTime: string;
  fulfillmentType: FulfillmentType;
  locationLabel: string;
  today: string;
  earliestDate: string | null;
  todayCutoffAt: string | null;
  generatedAt: string;
  days: AvailableDay[];
  paused?: boolean;
  pauseMessage?: string;
  pausedUntil?: string;
  disabled?: boolean;
  postalCodeRequired?: boolean;
  postalCodeBlocked?: boolean;
  postalCodeMessage?: string;
};

export function resolvePrepHours(
  schedule: SerializedSchedule,
  productId?: string | null,
): number {
  const override = productId
    ? schedule.productOverrides?.[productId]
    : undefined;
  if (override?.prepHours) {
    return override.prepHours;
  }
  return schedule.prepHours;
}

export function isProductSchedulingDisabled(
  schedule: SerializedSchedule,
  productId?: string | null,
): boolean {
  if (!productId) return false;
  return Boolean(schedule.productOverrides?.[productId]?.disabled === true);
}

/** Weekdays a product may be scheduled on, or null when unrestricted. */
export function resolveOperatingDaysForProduct(
  schedule: SerializedSchedule,
  productId?: string | null,
): number[] | null {
  const days = productId
    ? schedule.productOverrides?.[productId]?.availableDays
    : undefined;
  if (!days || days.length === 0) return null;
  return days;
}

export function effectiveCutoffForDate(
  schedule: SerializedSchedule,
  isoDate: string,
  productId?: string | null,
): string {
  const override = schedule.dateOverrides?.[isoDate];
  if (override?.cutoffTime && TIME_PATTERN.test(override.cutoffTime)) {
    return override.cutoffTime;
  }
  const productCutoff = productId
    ? schedule.productOverrides?.[productId]?.cutoffTime
    : undefined;
  if (productCutoff && TIME_PATTERN.test(productCutoff)) {
    return productCutoff;
  }
  const weekday = weekdayForIso(isoDate);
  const weekdayCutoff = schedule.cutoffTimes?.[String(weekday)];
  if (weekdayCutoff && TIME_PATTERN.test(weekdayCutoff)) {
    return weekdayCutoff;
  }
  return TIME_PATTERN.test(schedule.cutoffTime)
    ? schedule.cutoffTime
    : "11:00";
}

function fulfillmentTypeOf(schedule: SerializedSchedule): FulfillmentType {
  if (schedule.fulfillmentType === "pickup") return "pickup";
  if (schedule.fulfillmentType === "shipping") return "shipping";
  return "delivery";
}

/**
 * Generate the configured slots for one day. When `isoDate` is provided,
 * slots that start before `earliestMs` (lead time) are marked unavailable.
 */
export function generateSlotsForDay(
  schedule: SerializedSchedule,
  options: {
    isoDate?: string;
    earliestMs?: number;
    bookedBySlot?: Record<string, number>;
    remainingCapacity?: number;
  } = {},
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const { slotStartHour, slotEndHour, slotDurationMin, timezone } = schedule;
  const slotCapacity = schedule.slotCapacity ?? 0;
  const remainingCapacity = options.remainingCapacity ?? Infinity;
  const bookedBySlot = options.bookedBySlot ?? {};

  let cursor = slotStartHour * 60;
  const end = slotEndHour * 60;

  while (cursor + slotDurationMin <= end) {
    const label = formatSlotRange(cursor, slotDurationMin);
    const booked = bookedBySlot[label] ?? 0;
    const slotRemaining =
      slotCapacity > 0 ? Math.max(0, slotCapacity - booked) : undefined;
    const leadTimeOk =
      options.isoDate === undefined
        ? true
        : localDateTimeToUtcMs(options.isoDate, cursor, timezone) >=
          (options.earliestMs ?? 0);
    const available =
      leadTimeOk &&
      remainingCapacity > 0 &&
      (slotCapacity <= 0 || booked < slotCapacity);

    slots.push({
      label,
      value: label,
      available,
      ...(slotRemaining !== undefined ? { remaining: slotRemaining } : {}),
    });
    cursor += slotDurationMin;
  }

  return slots;
}

function clampHorizon(value: number): number {
  if (!Number.isFinite(value)) return 21;
  return Math.min(MAX_HORIZON_DAYS, Math.max(1, Math.trunc(value)));
}

/**
 * Pure availability planner — no database access. Used by the app proxy and
 * by unit tests.
 */
export function planAvailableDays(
  schedule: SerializedSchedule,
  options: {
    productId?: string | null;
    horizonDays?: number;
    now?: Date;
    bookings?: BookingsByDate;
  } = {},
): SlotsResponse {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const merchantHorizon = clampHorizon(
    schedule.bookingHorizonDays ?? 21,
  );
  const horizonDays = Math.min(
    merchantHorizon,
    options.horizonDays === undefined
      ? merchantHorizon
      : clampHorizon(options.horizonDays),
  );
  const prepHours = resolvePrepHours(schedule, options.productId);
  const earliestMs = nowMs + prepHours * 60 * 60 * 1000;
  const productDays = resolveOperatingDaysForProduct(
    schedule,
    options.productId,
  );

  const zonedNow = getZonedParts(now, schedule.timezone);
  const todayIso = toIsoDate(zonedNow.year, zonedNow.month, zonedNow.day);
  const nowMinutes = zonedNow.hour * 60 + zonedNow.minute;

  const blackoutSet = new Set(schedule.blackoutDates ?? []);
  const operatingSet = new Set(schedule.operatingDays ?? []);
  const bookings = options.bookings ?? {};
  const days: AvailableDay[] = [];
  const disabled = isProductSchedulingDisabled(schedule, options.productId);

  for (let offset = 0; offset < horizonDays; offset++) {
    const isoDate = addDaysToIso(todayIso, offset);
    if (!isValidDeliveryDate(isoDate)) continue;

    const override = schedule.dateOverrides?.[isoDate];
    if (override?.closed === true) continue;

    if (disabled) continue;

    const weekday = weekdayForIso(isoDate);
    const hasOverride = Boolean(override);
    if (!hasOverride && blackoutSet.has(isoDate)) continue;
    if (!operatingSet.has(weekday) && !hasOverride) continue;
    if (
      !hasOverride &&
      productDays &&
      !productDays.includes(weekday)
    ) {
      continue;
    }

    const effectiveCutoff = effectiveCutoffForDate(
      schedule,
      isoDate,
      options.productId,
    );
    const cutoffMinutes = parseCutoffMinutes(effectiveCutoff);

    if (offset === 0) {
      if (!schedule.sameDayEnabled && !hasOverride) continue;
      if (nowMinutes >= cutoffMinutes) continue;
    }

    const capacity = override?.capacity ?? schedule.dailyCapacity;
    if (capacity <= 0) continue;

    const snapshot = bookings[isoDate];
    const bookedTotal = snapshot?.total ?? 0;
    const remaining = Math.max(0, capacity - bookedTotal);
    if (remaining <= 0) continue;

    const slots = generateSlotsForDay(schedule, {
      isoDate,
      earliestMs,
      bookedBySlot: snapshot?.bySlot,
      remainingCapacity: remaining,
    });

    if (!slots.some((slot) => slot.available)) continue;

    days.push({
      date: isoDate,
      label: formatDayLabel(isoDate),
      slots,
      remainingCapacity: remaining,
      capacity,
      cutoffTime: effectiveCutoff,
      ...(override?.note ? { note: override.note } : {}),
    });
  }

  let todayCutoffAt: string | null = null;
  if (days.some((day) => day.date === todayIso)) {
    const todayCutoff = effectiveCutoffForDate(
      schedule,
      todayIso,
      options.productId,
    );
    const todayCutoffMinutes = parseCutoffMinutes(todayCutoff);
    if (nowMinutes < todayCutoffMinutes) {
      todayCutoffAt = new Date(
        localDateTimeToUtcMs(
          todayIso,
          todayCutoffMinutes,
          schedule.timezone,
        ),
      ).toISOString();
    }
  }

  return {
    scheduleId: schedule.id,
    scheduleTitle: schedule.title,
    timezone: schedule.timezone,
    cutoffTime: schedule.cutoffTime,
    fulfillmentType: fulfillmentTypeOf(schedule),
    locationLabel: schedule.locationLabel ?? "",
    today: todayIso,
    earliestDate: days[0]?.date ?? null,
    todayCutoffAt,
    generatedAt: now.toISOString(),
    days,
    ...(disabled ? { disabled: true } : {}),
  };
}

export async function computeAvailableSlots(
  shop: string,
  schedule: SerializedSchedule,
  options: {
    productId?: string | null;
    horizonDays?: number;
    now?: Date;
    bookings?: BookingsByDate;
  } = {},
): Promise<SlotsResponse> {
  const now = options.now ?? new Date();
  if (options.bookings) {
    return planAvailableDays(schedule, { ...options, now });
  }

  const zonedNow = getZonedParts(now, schedule.timezone);
  const startIso = toIsoDate(zonedNow.year, zonedNow.month, zonedNow.day);
  const merchantHorizon = clampHorizon(schedule.bookingHorizonDays ?? 21);
  const requested =
    options.horizonDays === undefined
      ? merchantHorizon
      : clampHorizon(options.horizonDays);
  const endIso = addDaysToIso(startIso, Math.min(merchantHorizon, requested) - 1);

  const bookings = await getBookingsForRange(
    shop,
    schedule.id,
    startIso,
    endIso,
  );

  return planAvailableDays(schedule, {
    ...options,
    now,
    bookings,
  });
}

export async function validateSlotSelection(
  shop: string,
  schedule: SerializedSchedule,
  deliveryDate: string,
  deliverySlot: string | null,
  productId?: string | null,
): Promise<{ valid: boolean; reason?: string }> {
  if (!isValidDeliveryDate(deliveryDate)) {
    return { valid: false, reason: "Invalid delivery date" };
  }

  if (deliverySlot && !isValidSlotLabel(deliverySlot)) {
    return { valid: false, reason: "Invalid delivery time slot" };
  }

  const availability = await computeAvailableSlots(shop, schedule, {
    productId,
    horizonDays: MAX_HORIZON_DAYS,
  });

  const day = availability.days.find((d) => d.date === deliveryDate);
  if (!day) {
    return { valid: false, reason: "Selected date is not available" };
  }

  if (deliverySlot) {
    const slot = day.slots.find((s) => s.value === deliverySlot);
    if (!slot?.available) {
      return { valid: false, reason: "Selected time slot is not available" };
    }
  }

  return { valid: true };
}
