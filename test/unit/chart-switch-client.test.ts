import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHART_TYPES, CHART_SHAPE_RECOMMEND } from "../../src/lib/chart-pref-core";

// Load the shipped browser control exactly as served (public/js), in a
// sandbox global, so the test covers the real artifact not a copy.
function loadClient() {
  const src = readFileSync("public/js/chart-switch-client.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.ChartSwitchClient;
}

function jsonRes(status: number, body: unknown) {
  return { ok: status < 300, status, json: async () => body };
}

const renderResult = (over: Record<string, unknown> = {}) => ({
  chart: "line", chart_source: "recommend", shape: "time_series",
  pref: null, view_only: true, color: "green",
  freshness: "2026-12-23T10:44:00.000Z", days: 14, points: [], total: 0,
  scope: "session_workspaces", ...over,
});

describe("chart switch client (shipped public/js)", () => {
  it("twelve-chart registry and shape map match backend core", () => {
    const c = loadClient();
    expect(c.CHART_TYPES).toEqual([...CHART_TYPES]);
    expect(c.SHAPE_RECOMMEND).toEqual(CHART_SHAPE_RECOMMEND);
    expect(Object.keys(c.CHART_LABELS)).toHaveLength(12);
  });

  it("render posts chart.render via /cockpit/api/call same-origin JSON", async () => {
    const calls: any[] = [];
    const fetchImpl = async (url: string, init: any) => {
      calls.push([url, init]);
      return jsonRes(200, { ok: true, column: "chart", method: "render", result: renderResult() });
    };
    const client = loadClient().createChartSwitchClient({ fetchImpl });
    const r = await client.render({});
    expect(r.chart).toBe("line");
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe("/cockpit/api/call");
    expect(calls[0][1].credentials).toBe("same-origin");
    expect(calls[0][1].headers["content-type"]).toBe("application/json");
    expect(JSON.parse(calls[0][1].body)).toEqual({
      column: "chart", method: "render", args: [{ shape: "time_series" }],
    });
    expect(client.state()).toEqual({
      chart: "line", chart_source: "recommend", pref: null, shape: "time_series",
    });
  });

  it("switchTo persists server pref then renders explicit chart", async () => {
    const bodies: any[] = [];
    const fetchImpl = async (_url: string, init: any) => {
      const body = JSON.parse(init.body);
      bodies.push(body);
      return body.method === "set_pref"
        ? jsonRes(200, { ok: true, result: { ok: true, pref: "ring", scope: "own_user" } })
        : jsonRes(200, {
            ok: true,
            result: renderResult({ chart: "ring", chart_source: "explicit", pref: "ring" }),
          });
    };
    const client = loadClient().createChartSwitchClient({ fetchImpl });
    const r = await client.switchTo("ring");
    expect(r.chart).toBe("ring");
    expect(bodies).toEqual([
      { column: "chart", method: "set_pref", args: ["ring"] },
      { column: "chart", method: "render", args: [{ shape: "time_series", chart: "ring" }] },
    ]);
    expect(client.state().pref).toBe("ring");
  });

  it("bad chart/shape refused locally, zero requests", async () => {
    let n = 0;
    const fetchImpl = async () => { n++; return jsonRes(200, { ok: true, result: renderResult() }); };
    const client = loadClient().createChartSwitchClient({ fetchImpl });
    await expect(client.switchTo("pie")).rejects.toMatchObject({ code: "bad_chart" });
    await expect(client.render({ shape: "nope" })).rejects.toMatchObject({ code: "bad_shape" });
    expect(n).toBe(0);
  });

  it("backend error surfaces fail-closed, never fake success", async () => {
    const fetchImpl = async () =>
      jsonRes(503, { ok: false, error: "backend_not_connected:chart" });
    const client = loadClient().createChartSwitchClient({ fetchImpl });
    await expect(client.render({})).rejects.toMatchObject({
      code: "backend_not_connected:chart", status: 503,
    });
    expect(client.state().chart).toBeNull();
  });

  it("render response missing 八维色/freshness/view_only refused", async () => {
    for (const over of [{ color: "" }, { freshness: "" }, { view_only: false }]) {
      const fetchImpl = async () =>
        jsonRes(200, { ok: true, result: renderResult(over) });
      const client = loadClient().createChartSwitchClient({ fetchImpl });
      await expect(client.render({})).rejects.toMatchObject({
        code: "bad_render_response",
      });
    }
  });

  it("render response missing/bad real points refused", async () => {
    for (const over of [
      { points: undefined }, { points: "x" },
      { points: [{ day: "bad", entries: 1 }] },
      { points: [{ day: "2026-12-23", entries: -1 }] },
    ]) {
      const fetchImpl = async () =>
        jsonRes(200, { ok: true, result: renderResult(over) });
      const client = loadClient().createChartSwitchClient({ fetchImpl });
      await expect(client.render({})).rejects.toMatchObject({
        code: "bad_render_response",
      });
    }
  });

  it("pointsToSvg draws real points for line/bar, honest empty otherwise", () => {
    const c = loadClient();
    const pts = [
      { day: "2026-12-21", entries: 0 },
      { day: "2026-12-22", entries: 3 },
      { day: "2026-12-23", entries: 6 },
    ];
    const line = c.pointsToSvg("line", pts);
    expect(line).toContain("<polyline");
    expect(line).toContain("2026-12-22: 3");
    const bar = c.pointsToSvg("bar", pts);
    expect(bar.match(/<rect/g)).toHaveLength(3);
    expect(bar).toContain("2026-12-23: 6");
    // 十图渲染器全接真实 points: 每图出 svg 且带真实日/值, 不假画
    for (const chart of c.CHART_TYPES) {
      const svg = c.pointsToSvg(chart, pts);
      expect(svg, chart).toContain("<svg");
      expect(svg, chart).toContain("2026-12-2");
    }
    expect(c.pointsToSvg("ring", pts)).toContain("总 9");
    expect(c.pointsToSvg("candlestick", pts)).toContain("开0 高6 低0 收6");
    expect(c.pointsToSvg("sankey", pts)).toContain("前半窗: 0");
    expect(c.pointsToSvg("sankey", pts)).toContain("总量: 9");
    expect(c.pointsToSvg("funnel", pts)).toContain("第4段 6");
    expect(c.pointsToSvg("bazi_radar", pts)).toContain("活跃 67%");
    // map_heat 无地理维度明示按日热区, 不假地图
    expect(c.pointsToSvg("map_heat", pts)).toContain("无地理维度");
    // 空/坏点不画
    expect(c.pointsToSvg("line", [])).toBe("");
    expect(c.pointsToSvg("line", [{ day: "x", entries: 1 }])).toBe("");
    expect(c.isValidPoints(pts)).toBe(true);
  });

  it("index.html wires the control container and script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-chart-switch"');
    expect(html).toContain('src="js/chart-switch-client.js"');
  });
});
