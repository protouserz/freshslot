import { describe, expect, it } from "vitest";
import {
  formatDateOverridesText,
  parseDateOverridesText,
} from "./schedule-text";

describe("parseDateOverridesText", () => {
  it("parses closed, capacity, cutoff, and note options", () => {
    const parsed = parseDateOverridesText(
      [
        "# holiday hours",
        "",
        "2026-12-25 closed",
        "2026-12-24 capacity=30 cutoff=12:00 note=Christmas Eve hours",
        "2026-12-31 note=New Year's Eve pickup only",
      ].join("\n"),
    );
    expect(parsed).toEqual({
      ok: true,
      value: {
        "2026-12-24": {
          capacity: 30,
          cutoffTime: "12:00",
          note: "Christmas Eve hours",
        },
        "2026-12-25": { closed: true },
        "2026-12-31": { note: "New Year's Eve pickup only" },
      },
    });
  });

  it("round-trips with formatDateOverridesText", () => {
    const overrides = {
      "2026-12-24": {
        capacity: 20,
        cutoffTime: "10:30",
        note: "Short day",
      },
      "2026-12-25": { closed: true },
    };
    const text = formatDateOverridesText(overrides);
    expect(text).toBe(
      [
        "2026-12-24 capacity=20 cutoff=10:30 note=Short day",
        "2026-12-25 closed",
      ].join("\n"),
    );
    expect(parseDateOverridesText(text)).toEqual({ ok: true, value: overrides });
  });

  it("rejects malformed lines with line numbers", () => {
    expect(parseDateOverridesText("12/25/2026 closed")).toEqual({
      ok: false,
      error:
        "Date override line 1: start with a date in YYYY-MM-DD format.",
    });
    expect(parseDateOverridesText("\n2026-12-24")).toMatchObject({
      ok: false,
      error: expect.stringContaining("line 2"),
    });
    expect(parseDateOverridesText("2026-12-24 capacity=0")).toMatchObject({
      ok: false,
      error: expect.stringContaining("capacity must be between 1 and 10000"),
    });
    expect(parseDateOverridesText("2026-12-24 capacity=10001")).toMatchObject({
      ok: false,
      error: expect.stringContaining("capacity must be between 1 and 10000"),
    });
    expect(parseDateOverridesText("2026-12-24 cutoff=24:00")).toMatchObject({
      ok: false,
      error: expect.stringContaining("cutoff must use HH:MM"),
    });
    expect(parseDateOverridesText("2026-12-24 open")).toMatchObject({
      ok: false,
      error: expect.stringContaining('unknown option "open"'),
    });
    expect(
      parseDateOverridesText(`2026-12-24 note=${"x".repeat(121)}`),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("120 characters or fewer"),
    });
  });

  it("ignores blank input", () => {
    expect(parseDateOverridesText(" \n\n # comment")).toEqual({
      ok: true,
      value: {},
    });
  });
});
