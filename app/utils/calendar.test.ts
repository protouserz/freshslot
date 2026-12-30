import { describe, expect, it } from "vitest";
import { buildMonthMeta, normalizeMonth } from "./calendar";

describe("orders calendar helpers", () => {
  it("builds month metadata with prev/next links", () => {
    const meta = buildMonthMeta("2026-12");
    expect(meta.startIso).toBe("2026-12-01");
    expect(meta.endIso).toBe("2026-12-31");
    expect(meta.daysInMonth).toBe(31);
    expect(meta.firstWeekday).toBe(2); // Dec 1, 2026 is a Tuesday
    expect(meta.label).toBe("December 2026");
    expect(meta.prevMonth).toBe("2026-11");
    expect(meta.nextMonth).toBe("2027-01");
  });

  it("handles leap years and month rollover", () => {
    const meta = buildMonthMeta("2028-02");
    expect(meta.daysInMonth).toBe(29);
    expect(buildMonthMeta("2026-01").prevMonth).toBe("2025-12");
  });

  it("normalizes invalid months to today's month", () => {
    expect(normalizeMonth("2026-07", "2026-12-29")).toBe("2026-07");
    expect(normalizeMonth("2026-13", "2026-12-29")).toBe("2026-12");
    expect(normalizeMonth(null, "2026-12-29")).toBe("2026-12");
  });
});
