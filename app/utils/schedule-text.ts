import type { DateOverrides } from "../types/schedule";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

/**
 * Merchant-friendly date override lines:
 *   2026-12-25 closed
 *   2026-12-24 capacity=30 cutoff=12:00 note=Christmas Eve hours
 */
export function parseDateOverridesText(raw: string): ParseResult<DateOverrides> {
  const result: DateOverrides = {};
  const lines = raw.split(/\r?\n/);

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index].trim();
    if (!line || line.startsWith("#")) continue;
    const lineNumber = index + 1;

    const firstSpace = line.search(/\s/);
    const date = firstSpace === -1 ? line : line.slice(0, firstSpace);
    if (!DATE_PATTERN.test(date)) {
      return {
        ok: false,
        error: `Date override line ${lineNumber}: start with a date in YYYY-MM-DD format.`,
      };
    }

    const rest = firstSpace === -1 ? "" : line.slice(firstSpace).trim();
    const override: DateOverrides[string] = {};
    let cursor = rest;

    while (cursor.length > 0) {
      const noteMatch = cursor.match(/^note=(.*)$/);
      if (noteMatch) {
        const note = noteMatch[1].trim();
        if (note.length > 120) {
          return {
            ok: false,
            error: `Date override line ${lineNumber}: note must be 120 characters or fewer.`,
          };
        }
        if (note) override.note = note;
        cursor = "";
        break;
      }

      const tokenMatch = cursor.match(/^(\S+)(?:\s+|$)/);
      if (!tokenMatch) break;
      const token = tokenMatch[1];
      cursor = cursor.slice(token.length).trim();

      if (token === "closed") {
        override.closed = true;
        continue;
      }

      const capacityMatch = token.match(/^capacity=(\d+)$/);
      if (capacityMatch) {
        const capacity = Number(capacityMatch[1]);
        if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
          return {
            ok: false,
            error: `Date override line ${lineNumber}: capacity must be between 1 and 10000.`,
          };
        }
        override.capacity = capacity;
        continue;
      }

      const cutoffMatch = token.match(/^cutoff=(\d{2}:\d{2})$/);
      if (cutoffMatch) {
        if (!TIME_PATTERN.test(cutoffMatch[1])) {
          return {
            ok: false,
            error: `Date override line ${lineNumber}: cutoff must use HH:MM (24-hour).`,
          };
        }
        override.cutoffTime = cutoffMatch[1];
        continue;
      }

      return {
        ok: false,
        error: `Date override line ${lineNumber}: unknown option "${token}". Use closed, capacity=N, cutoff=HH:MM, or note=…`,
      };
    }

    if (Object.keys(override).length === 0) {
      return {
        ok: false,
        error: `Date override line ${lineNumber}: add closed, capacity=N, cutoff=HH:MM, or note=…`,
      };
    }

    if (Object.keys(result).length >= 366 && !result[date]) {
      return {
        ok: false,
        error: "Too many date overrides (maximum 366).",
      };
    }

    result[date] = override;
  }

  return { ok: true, value: result };
}

export function formatDateOverridesText(overrides: DateOverrides): string {
  return Object.keys(overrides)
    .sort()
    .map((date) => {
      const override = overrides[date] ?? {};
      const parts = [date];
      if (override.closed) parts.push("closed");
      if (typeof override.capacity === "number") {
        parts.push(`capacity=${override.capacity}`);
      }
      if (override.cutoffTime) parts.push(`cutoff=${override.cutoffTime}`);
      if (override.note) parts.push(`note=${override.note}`);
      return parts.join(" ");
    })
    .join("\n");
}
