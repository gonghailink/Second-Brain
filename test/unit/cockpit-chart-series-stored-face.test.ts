import { describe, expect, it } from "vitest";
import {
  fillChartSeries,
  judgeChartColor,
  normalizeSourceSeries,
} from "../../src/lib/chart-pref-core";

const now = Date.parse("2026-12-28T12:00:00Z");

describe("cockpit chart series stored face", () => {
  it("future/invalid/duplicate/huge points cannot fake green or Infinity", () => {
    const r = judgeChartColor([
      { day: "9999-12-31", entries: 5 },
      { day: "2026-12-29", entries: 5 },
      { day: "not-a-date", entries: 5 },
      { day: "2026-02-30", entries: 5 },
      { day: "2026-12-28", entries: 1e308 },
      { day: "2026-12-27", entries: 6e11 },
      { day: "2026-12-27", entries: 6e11 },
      { day: "2026-12-27", entries: 1 },
      { day: "2020-01-01", entries: 5 },
      { day: "2026-12-26", entries: 2 },
      { day: "2026-12-26", entries: 3 },
    ] as never, 14, now);
    expect(r.color).not.toBe("green");
    expect(r.signals).toMatchObject({
      total: 5, active_days: 1, latest_day: "2026-12-26",
      latest_age_days: 2,
    });
    expect(Number.isFinite(r.signals.total)).toBe(true);
    expect(r.signals.coverage).toBeLessThanOrEqual(1);
  });

  it("fill/normalize rebuild producer shape, clean points unchanged", () => {
    const pts = [
      { day: "2026-12-28", entries: 2 },
      { day: "2026-12-28", entries: 1 },
      { day: "2026-12-29", entries: 99 },
      { day: "2026-12-27", entries: Number.NaN },
      { day: "2026-12-26", entries: "5" },
      null,
    ] as never;
    expect(fillChartSeries(pts, 3, now)).toEqual([
      { day: "2026-12-26", entries: 0 },
      { day: "2026-12-27", entries: 0 },
      { day: "2026-12-28", entries: 3 },
    ]);
    expect(normalizeSourceSeries(pts, now)).toEqual([
      { day: "2026-12-28", entries: 3 },
    ]);
    const clean = judgeChartColor([
      { day: "2026-12-25", entries: 2 },
      { day: "2026-12-27", entries: 3 },
      { day: "2026-12-28", entries: 3 },
    ], 14, now);
    expect(clean).toMatchObject({ color: "green", verdict: "过" });
    expect(clean.signals.total).toBe(8);
  });
});
