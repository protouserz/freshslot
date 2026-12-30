import { pad2 } from "./time";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type MonthMeta = {
  month: string;
  year: number;
  monthNumber: number;
  label: string;
  startIso: string;
  endIso: string;
  prevMonth: string;
  nextMonth: string;
  firstWeekday: number;
  daysInMonth: number;
};

export function isValidMonth(value: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const [, month] = value.split("-").map(Number);
  return month >= 1 && month <= 12;
}

export function normalizeMonth(
  value: string | null,
  todayIso: string,
): string {
  if (value && isValidMonth(value)) return value;
  return todayIso.slice(0, 7);
}

export function buildMonthMeta(month: string): MonthMeta {
  const [year, monthNumber] = month.split("-").map(Number);
  const startIso = `${month}-01`;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const endIso = `${month}-${pad2(daysInMonth)}`;
  const firstWeekday = new Date(
    Date.UTC(year, monthNumber - 1, 1),
  ).getUTCDay();

  const prev = new Date(Date.UTC(year, monthNumber - 2, 1));
  const next = new Date(Date.UTC(year, monthNumber, 1));
  const format = (date: Date) =>
    `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;

  return {
    month,
    year,
    monthNumber,
    label: `${MONTH_NAMES[monthNumber - 1]} ${year}`,
    startIso,
    endIso,
    prevMonth: format(prev),
    nextMonth: format(next),
    firstWeekday,
    daysInMonth,
  };
}
