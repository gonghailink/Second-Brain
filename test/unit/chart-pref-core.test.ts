import { describe, expect, it } from "vitest";
import {
  CHART_SHAPES,
  CHART_TYPES,
  SIX_GRID_TEMPLATES,
  fillChartSeries,
  getChartPref,
  isSixGridTemplate,
  judgeChartColor,
  parseChartRenderArgs,
  parseSixGridPref,
  resolveChart,
  setChartPref,
} from "../../src/lib/chart-pref-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const ctx = { session };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const prefs = new Map<string, string>();
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async first() {
          if (sql.includes("chart_prefs")) {
            const v = prefs.get(String(call.binds[0]));
            return v ? { chart_type: v } : null;
          }
          return { ok: 1 };
        },
        async all() {
          if (sql.includes("date("))
            return { results: [{ day: "2026-12-22", entries: 3 }] };
          return { results: [] };
        },
        async run() {
          if (sql.startsWith("INSERT INTO chart_prefs"))
            prefs.set(String(call.binds[0]), String(call.binds[1]));
          if (sql.startsWith("DELETE FROM chart_prefs"))
            prefs.delete(String(call.binds[0]));
          return { success: true };
        },
      };
    },
  };
  return { env: { DB } as never, calls, prefs };
}

describe("chart pref core (十二图/形状/偏好落表)", () => {
  it("twelve charts, twelve shapes, recommend covers all", () => {
    expect(CHART_TYPES).toHaveLength(12);
    expect(CHART_SHAPES).toHaveLength(12);
    for (const shape of CHART_SHAPES) {
      const r = resolveChart({ explicit: null, pref: null, shape });
      expect(CHART_TYPES).toContain(r.chart);
      expect(r.chart_source).toBe("recommend");
    }
  });

  it("precedence explicit > pref > recommend", () => {
    expect(resolveChart({ explicit: "bar", pref: "heatmap", shape: "time_series" }))
      .toEqual({ chart: "bar", chart_source: "explicit" });
    expect(resolveChart({ explicit: null, pref: "heatmap", shape: "time_series" }))
      .toEqual({ chart: "heatmap", chart_source: "pref" });
    expect(resolveChart({ explicit: null, pref: null, shape: "ohlc" }))
      .toEqual({ chart: "candlestick", chart_source: "recommend" });
  });

  it("parse: legacy days, positional, options object; garbage refused", () => {
    expect(parseChartRenderArgs([14])).toEqual({ days: 14, chart: null, shape: "time_series", sid: null, series: null });
    expect(parseChartRenderArgs([7, "bar", "category"]))
      .toEqual({ days: 7, chart: "bar", shape: "category", sid: null, series: null });
    expect(parseChartRenderArgs([{ days: 999, chart: "funnel", shape: "conversion" }]))
      .toEqual({ days: 90, chart: "funnel", shape: "conversion", sid: null, series: null });
    expect(parseChartRenderArgs([])).toEqual({ days: 14, chart: null, shape: "time_series", sid: null, series: null });
    expect(() => parseChartRenderArgs([{ chart: "pie" }])).toThrow("bad_chart");
    expect(() => parseChartRenderArgs([{ shape: "blob" }])).toThrow("bad_shape");
    expect(() => parseChartRenderArgs([{ days: "14" }])).toThrow("bad_days");
    expect(() => parseChartRenderArgs([{ chart: "bar", role: "admin" }]))
      .toThrow("unknown_field:role");
    expect(() => parseChartRenderArgs([["bar"]])).toThrow("bad_render_args");
  });

  it("pref table skeleton: set/get/clear roundtrip, bad chart pre-write", async () => {
    const { env, calls, prefs } = fakeEnv();
    const db = (env as { DB: never }).DB;
    expect(await getChartPref(db, "usr-m")).toBeNull();
    expect(await setChartPref(db, "usr-m", "heatmap", 123)).toEqual({ pref: "heatmap" });
    expect(prefs.get("usr-m")).toBe("heatmap");
    expect(calls.some((c) => c.sql.startsWith("CREATE TABLE IF NOT EXISTS chart_prefs"))).toBe(true);
    expect(await getChartPref(db, "usr-m")).toBe("heatmap");
    expect(await getChartPref(db, "usr-other")).toBeNull();
    await expect(setChartPref(db, "usr-m", "pie")).rejects.toThrow("bad_chart");
    expect(prefs.get("usr-m")).toBe("heatmap");
    expect(await setChartPref(db, "usr-m", null)).toEqual({ pref: null });
    expect(await getChartPref(db, "usr-m")).toBeNull();
  });

  it("backend render收chart/shape, set_pref落表后render命中偏好", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    // legacy call still line via recommend
    const r0 = (await b.chart!.render(14, ctx)) as { chart: string; chart_source: string };
    expect(r0).toMatchObject({ chart: "line", chart_source: "recommend" });
    // explicit chart + shape
    const r1 = (await b.chart!.render({ days: 7, chart: "bar", shape: "category" }, ctx)) as {
      chart: string; chart_source: string; shape: string; view_only: boolean; color: string;
    };
    expect(r1).toMatchObject({ chart: "bar", chart_source: "explicit", shape: "category", view_only: true, color: "yellow" });
    // shape recommend
    const r2 = (await b.chart!.render({ shape: "flow" }, ctx)) as { chart: string };
    expect(r2.chart).toBe("sankey");
    // set_pref then render hits pref; explicit overrides pref
    expect(await b.chart!.set_pref("heatmap", ctx)).toMatchObject({ ok: true, pref: "heatmap" });
    const r3 = (await b.chart!.render(14, ctx)) as { chart: string; chart_source: string; pref: string };
    expect(r3).toMatchObject({ chart: "heatmap", chart_source: "pref", pref: "heatmap" });
    const r4 = (await b.chart!.render({ chart: "bar" }, ctx)) as { chart: string; chart_source: string };
    expect(r4).toMatchObject({ chart: "bar", chart_source: "explicit" });
    // garbage refused before series query
    const before = calls.filter((c) => c.sql.includes("date(")).length;
    await expect(b.chart!.render({ chart: "pie" }, ctx)).rejects.toThrow("bad_chart");
    await expect(b.chart!.render({ shape: "blob" }, ctx)).rejects.toThrow("bad_shape");
    await expect(b.chart!.set_pref("pie", ctx)).rejects.toThrow("bad_chart");
    expect(calls.filter((c) => c.sql.includes("date(")).length).toBe(before);
    // clear restores recommend
    expect(await b.chart!.set_pref(null, ctx)).toMatchObject({ ok: true, pref: null });
    const r5 = (await b.chart!.render(14, ctx)) as { chart: string; chart_source: string };
    expect(r5).toMatchObject({ chart: "line", chart_source: "recommend" });
  });
});

describe("judgeChartColor 八维色真判定", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("no data = yellow 待补, never green", () => {
    const r = judgeChartColor([], 14, now);
    expect(r).toMatchObject({ color: "yellow", verdict: "待补", reasons: ["no_data"] });
  });
  it("active fresh vs baseline = green 过", () => {
    const r = judgeChartColor([
      { day: "2026-12-18", entries: 2 },
      { day: "2026-12-20", entries: 3 },
      { day: "2026-12-22", entries: 4 },
      { day: "2026-12-23", entries: 3 },
    ], 14, now);
    expect(r.color).toBe("green");
    expect(r.verdict).toBe("过");
    expect(r.signals.total).toBe(12);
  });
  it("single day / stale / declining = yellow 待补 with reasons", () => {
    expect(judgeChartColor([{ day: "2026-12-22", entries: 3 }], 14, now).color).toBe("yellow");
    const stale = judgeChartColor([
      { day: "2026-12-17", entries: 2 }, { day: "2026-12-18", entries: 2 },
      { day: "2026-12-19", entries: 2 },
    ], 14, now);
    expect(stale.color).toBe("yellow");
    expect(stale.reasons.some((x) => x.startsWith("stale_latest"))).toBe(true);
  });
  it("flow stopped (baseline>0 recent=0 old) = red 不过", () => {
    const r = judgeChartColor([
      { day: "2026-12-10", entries: 5 }, { day: "2026-12-11", entries: 5 },
      { day: "2026-12-12", entries: 5 },
    ], 14, now);
    expect(r).toMatchObject({ color: "red", verdict: "不过", reasons: ["data_flow_stopped"] });
  });
});

describe("fillChartSeries 真实序列零填", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("缺日补 0 连续 days 点, 窗外/坏点丢弃, 同日求和", () => {
    const r = fillChartSeries([
      { day: "2026-12-21", entries: 2 },
      { day: "2026-12-21", entries: 1 },
      { day: "2026-12-23", entries: 5 },
      { day: "2026-11-01", entries: 99 },
      { day: "bad", entries: 7 },
      { day: "2026-12-22", entries: -1 },
    ], 4, now);
    expect(r).toEqual([
      { day: "2026-12-20", entries: 0 },
      { day: "2026-12-21", entries: 3 },
      { day: "2026-12-22", entries: 0 },
      { day: "2026-12-23", entries: 5 },
    ]);
  });
  it("空序列全零不冒充有数据; days 钳制 1..90", () => {
    expect(fillChartSeries([], 3, now).every((pt) => pt.entries === 0)).toBe(true);
    expect(fillChartSeries([], 999, now)).toHaveLength(90);
    expect(fillChartSeries([], 0, now)).toHaveLength(1);
  });
  it("backend render 回连续真实序列 points+series, total 为真实合计", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b.chart!.render({ days: 7, chart: "line" }, ctx)) as {
      series: string; total: number;
      points: { day: string; entries: number }[];
    };
    expect(r.series).toBe("entries_per_day");
    expect(r.points).toHaveLength(7);
    expect(r.points.every((pt) => /^\d{4}-\d{2}-\d{2}$/.test(pt.day) && pt.entries >= 0)).toBe(true);
    expect(r.total).toBe(3);
  });
});

describe("parseSixGridPref 六格自己设置严格校验", () => {
  const cell = (over: Record<string, unknown> = {}) => ({
    chart: "line", template: "crystal", concentration: 100, ...over,
  });
  const six = () => ({
    cells: [
      cell(),
      cell({ chart: "bar", template: "clear", concentration: 0 }),
      cell({ chart: "ring", template: "glass", concentration: 50 }),
      cell({ chart: "bazi_radar", template: "nebula", concentration: 75 }),
      cell({ chart: "heatmap", template: "aurora", concentration: 25 }),
      cell({ chart: "scatter", template: "solid", concentration: 100 }),
    ],
  });

  it("恰 6 格 + 六模板白名单 + 浓度边界 0/100 过, 回规范副本不别名", () => {
    const input = six();
    const r = parseSixGridPref(input);
    expect(r.cells).toHaveLength(6);
    expect(r.cells.map((c) => c.template)).toEqual([...SIX_GRID_TEMPLATES]);
    expect(r.cells[1].concentration).toBe(0);
    expect(r.cells[0].concentration).toBe(100);
    expect(r.cells[0]).not.toBe(input.cells[0]);
    for (const t of SIX_GRID_TEMPLATES) expect(isSixGridTemplate(t)).toBe(true);
    expect(isSixGridTemplate("Crystal")).toBe(false);
    expect(isSixGridTemplate("全透明")).toBe(false);
  });

  it("格数不是恰 6 拒 (0/5/7), 非对象/非数组拒", () => {
    expect(() => parseSixGridPref({ cells: [] }))
      .toThrow("six_grid_requires_six_cells");
    expect(() => parseSixGridPref({ cells: six().cells.slice(0, 5) }))
      .toThrow("six_grid_requires_six_cells");
    expect(() => parseSixGridPref({ cells: [...six().cells, cell()] }))
      .toThrow("six_grid_requires_six_cells");
    expect(() => parseSixGridPref(null)).toThrow("bad_six_grid");
    expect(() => parseSixGridPref(six().cells)).toThrow("bad_six_grid");
    expect(() => parseSixGridPref({ cells: "six" })).toThrow("bad_six_grid");
    expect(() => parseSixGridPref({})).toThrow("bad_six_grid");
  });

  it("模板白名单外拒, chart 白名单外拒, 多余字段拒", () => {
    const badTemplate = six();
    badTemplate.cells[2] = cell({ template: "hologram" });
    expect(() => parseSixGridPref(badTemplate))
      .toThrow("bad_six_grid_template");
    const badChart = six();
    badChart.cells[0] = cell({ chart: "pie" });
    expect(() => parseSixGridPref(badChart)).toThrow("bad_chart");
    expect(() => parseSixGridPref({ ...six(), role: "admin" }))
      .toThrow("unknown_field:role");
    const extra = six();
    extra.cells[1] = cell({ price: 0 });
    expect(() => parseSixGridPref(extra)).toThrow("unknown_field:price");
    const notObject = six();
    notObject.cells[3] = "nebula" as never;
    expect(() => parseSixGridPref(notObject)).toThrow("bad_six_grid_cell");
  });

  it("浓度只收 0-100 整数: 越界/小数/字符串/NaN/缺失全拒不钳制", () => {
    for (const concentration of [-1, 101, 50.5, "50", Number.NaN, null, undefined]) {
      const input = six();
      input.cells[4] = cell({ concentration });
      expect(() => parseSixGridPref(input))
        .toThrow("bad_six_grid_concentration");
    }
  });
});
