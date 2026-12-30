import { pad2, weekdayForIso } from "./time";

export type Holiday = {
  date: string;
  name: string;
};

function iso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  nth: number,
): string {
  const first = iso(year, month, 1);
  const firstWeekday = weekdayForIso(first);
  const offset = (weekday - firstWeekday + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return iso(year, month, day);
}

function lastWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastIso = iso(year, month, lastDay);
  const lastWeekday = weekdayForIso(lastIso);
  const offset = (lastWeekday - weekday + 7) % 7;
  return iso(year, month, lastDay - offset);
}

/** Common US retail holidays for quick blackout-date import. */
export function holidaysForYear(year: number): Holiday[] {
  return [
    { date: iso(year, 1, 1), name: "New Year's Day" },
    { date: lastWeekdayOfMonth(year, 5, 1), name: "Memorial Day" },
    { date: iso(year, 7, 4), name: "Independence Day" },
    { date: nthWeekdayOfMonth(year, 9, 1, 1), name: "Labor Day" },
    { date: nthWeekdayOfMonth(year, 11, 4, 4), name: "Thanksgiving" },
    { date: iso(year, 12, 24), name: "Christmas Eve" },
    { date: iso(year, 12, 25), name: "Christmas Day" },
    { date: iso(year, 12, 31), name: "New Year's Eve" },
  ];
}

export function commonHolidayDates(years: number[]): string[] {
  const dates = new Set<string>();
  for (const year of years) {
    for (const holiday of holidaysForYear(year)) dates.add(holiday.date);
  }
  return [...dates].sort();
}
