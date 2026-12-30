const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_PAUSE_MESSAGE =
  "We're taking a short break and not accepting new orders right now.";

export function isValidPauseDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * A schedule is paused for a store-local "today" date while pauseOrdersUntil
 * is a valid date on or after today (inclusive — the store reopens tomorrow).
 */
export function isShopPaused(
  settings: { pauseOrdersUntil?: string | null },
  todayIso: string,
): boolean {
  const until = (settings.pauseOrdersUntil ?? "").trim();
  if (!isValidPauseDate(until)) return false;
  return todayIso <= until;
}
