import { describe, it, expect } from "vitest";
import {
  parseStoredCalendarMeta,
  computeCalendarPlan,
  computeRetentionPrune,
} from "../../src/integrations/calendar";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-28T12:00:00Z");

describe("parseStoredCalendarMeta (brain180)", () => {
  it("keeps clean producer shape, astral key intact, no U+FFFD", () => {
    const meta = parseStoredCalendarMeta({
      "uid-1": { start: NOW + DAY, end: NOW + DAY + 3_600_000, isRecurring: false },
      "uid-\u{1F600}::2026-12-29T00:00:00.000Z": { start: NOW - DAY, end: NOW - DAY + 1000, isRecurring: true },
    }, NOW);
    expect(Object.keys(meta)).toHaveLength(2);
    expect(meta["uid-1"]).toEqual({ start: NOW + DAY, end: NOW + DAY + 3_600_000, isRecurring: false });
    expect(JSON.stringify(meta)).not.toContain("\uFFFD");
  });

  it("drops planted entries that would delete or prune a mirror", () => {
    const meta = parseStoredCalendarMeta({
      inf: { start: Infinity, end: Infinity, isRecurring: false },
      ancient: { start: NOW - 10 * 365 * DAY, end: NOW - 10 * 365 * DAY + 1000, isRecurring: false },
      far: { start: NOW + 10 * 365 * DAY, end: NOW + 10 * 365 * DAY + 1000, isRecurring: false },
      truthy: { start: NOW - DAY, end: NOW - DAY + 1000, isRecurring: "yes" },
      strnum: { start: String(NOW + DAY), end: String(NOW + DAY), isRecurring: false },
      reversed: { start: NOW + DAY, end: NOW, isRecurring: false },
      ghost: { start: NOW + DAY, end: NOW + DAY + 1000, isRecurring: false, extra: 1 },
      missing: { start: NOW + DAY, end: NOW + DAY + 1000 },
      frac: { start: NOW + 0.5, end: NOW + DAY, isRecurring: false },
      "bad\uD800key": { start: NOW + DAY, end: NOW + DAY + 1000, isRecurring: false },
    }, NOW);
    expect(meta).toEqual({});
    // The deletion faces see nothing to act on.
    const itemMap = { inf: { entryId: "e1", version: "v" }, ancient: { entryId: "e2", version: "v" } };
    expect(computeCalendarPlan([], itemMap, meta, NOW).deletedKeys).toEqual([]);
    expect(computeRetentionPrune(meta, NOW, { retentionMs: 180 * DAY, recurringRetentionMs: 0 })).toEqual([]);
  });

  it("non-object and array sources read absent; __proto__ lands as own entry", () => {
    expect(parseStoredCalendarMeta(null, NOW)).toEqual({});
    expect(parseStoredCalendarMeta("x", NOW)).toEqual({});
    expect(parseStoredCalendarMeta([{ start: NOW, end: NOW, isRecurring: false }], NOW)).toEqual({});
    const meta = parseStoredCalendarMeta(
      JSON.parse(`{"__proto__":{"start":${NOW + DAY},"end":${NOW + DAY + 1000},"isRecurring":false}}`),
      NOW,
    );
    expect(Object.hasOwn(meta, "__proto__")).toBe(true);
    expect(({} as Record<string, unknown>).start).toBeUndefined();
  });
});
