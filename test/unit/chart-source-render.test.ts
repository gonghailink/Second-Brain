import { describe, expect, it } from "vitest";
import { parseChartRenderArgs } from "../../src/lib/chart-pref-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const other = { session: { userId: "usr-o", role: "member" as const, exp: 1_900_000_000 } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const today = new Date().toISOString().slice(0, 10);
const series = [
  { day: today, value: 3 },
  { day: today, entries: 2 },
];

function fakeEnv() {
  const rows = [
    { user_id: "usr-m", sid: "stablecoin", kind: "user" },
    { user_id: "usr-a", sid: "base", kind: "mother" },
    { user_id: "usr-o", sid: "theirs", kind: "user" },
  ];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async first() { return null; },
        async all() {
          if (sql.includes("FROM chart_sources"))
            return { results: rows.filter((r) => r.sid === call.binds[0]) };
          return { results: [] };
        },
        async run() { return { success: true }; },
      };
    },
  };
  return { DB } as never;
}

describe("chart render 自添加源数据接线", () => {
  it("parse: sid+series validated, garbage refused pre-read", () => {
    const p = parseChartRenderArgs([{ sid: "stablecoin", series }]) as any;
    expect(p.sid).toBe("stablecoin");
    expect(p.series).toEqual([
      { day: today, entries: 3 },
      { day: today, entries: 2 },
    ]);
    expect(() => parseChartRenderArgs([{ series }])).toThrow("series_requires_source");
    expect(() => parseChartRenderArgs([{ sid: "stablecoin" }])).toThrow("source_series_required");
    expect(() => parseChartRenderArgs([{ sid: "bad sid!", series }])).toThrow("bad_sid");
    expect(() => parseChartRenderArgs([{ sid: "s1", series: [] }])).toThrow("empty_series");
    expect(() => parseChartRenderArgs([{ sid: "s1", series: [{ day: "2026-13-01", value: 1 }] }]))
      .toThrow("bad_series_point");
    expect(() => parseChartRenderArgs([{ sid: "s1", series: [{ day: today, value: -1 }] }]))
      .toThrow("bad_series_point");
    expect(() => parseChartRenderArgs([{ sid: "s1", series: [{ day: today, value: 1, x: 1 }] }]))
      .toThrow("unknown_field:x");
  });

  it("backend: own source renders supplied series, deduped by day", async () => {
    const chart = buildCockpitBackends(fakeEnv()).chart!;
    const r = await chart.render({ sid: "stablecoin", series }, member) as any;
    expect(r.series).toBe("source:stablecoin");
    expect(r.source).toMatchObject({ sid: "stablecoin", kind: "user", owner_scope: "own" });
    expect(r.points).toEqual([{ day: today, entries: 5 }]);
    expect(r.total).toBe(5);
    expect(r.view_only).toBe(true);
    expect(r.color).toBeTruthy();
    expect(r.freshness).toBeTruthy();
  });

  it("backend: mother source readable by member, other's user source hidden", async () => {
    const chart = buildCockpitBackends(fakeEnv()).chart!;
    const r = await chart.render({ sid: "base", series }, member) as any;
    expect(r.source).toMatchObject({ kind: "mother", owner_scope: "mother" });
    await expect(chart.render({ sid: "theirs", series }, member))
      .rejects.toThrow("source_not_found");
    await expect(chart.render({ sid: "nope", series }, member))
      .rejects.toThrow("source_not_found");
    const a = await chart.render({ sid: "theirs", series }, admin) as any;
    expect(a.source.owner_scope).toBe("admin");
    void other;
  });
});
