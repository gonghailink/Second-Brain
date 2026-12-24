import { describe, expect, it, vi, afterEach } from "vitest";
import { parseChartAddSourceArgs } from "../../src/lib/chart-pref-core";
import { validateSourceUrl, parseFetchedSeries, fetchChartSource } from "../../src/lib/chart-source-fetch-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const today = new Date().toISOString().slice(0, 10);
afterEach(() => vi.unstubAllGlobals());

function fakeEnv() {
  const rows = [
    { user_id: "usr-m", sid: "stablecoin", kind: "user", endpoint_url: "https://api.example.com/series" },
    { user_id: "usr-m", sid: "noendpoint", kind: "user", endpoint_url: null },
    { user_id: "usr-o", sid: "theirs", kind: "user", endpoint_url: "https://api.example.com/x" },
  ];
  const DB = { prepare(sql: string) { const c = { binds: [] as unknown[] }; return {
    bind(...b: unknown[]) { c.binds = b; return this; },
    async first() { return null; },
    async all() { return { results: sql.includes("FROM chart_sources") ? rows.filter(r => r.sid === c.binds[0]) : [] }; },
    async run() { return { success: true }; } }; } };
  return { DB } as never;
}

describe("chart 外部源自动抓取面", () => {
  it("endpoint_url: https public only, SSRF shapes refused", () => {
    expect(parseChartAddSourceArgs([{ sid: "s1", kind: "user", key_ref: "k1", endpoint_url: "https://api.example.com/v1" }]).endpointUrl)
      .toBe("https://api.example.com/v1");
    for (const u of ["http://api.example.com", "https://localhost/x", "https://127.0.0.1/x",
      "https://10.0.0.1/x", "https://192.168.1.1/x", "https://[::1]/x",
      "https://user:pass@api.example.com/x", "https://api.example.com/x?api_key=abc"])
      expect(() => validateSourceUrl(u), u).toThrow("bad_endpoint_url");
  });
  it("parse fetched series: array/object shapes, garbage refused", () => {
    expect(parseFetchedSeries([{ day: today, value: 2 }, { day: today, entries: 3 }]))
      .toEqual([{ day: today, entries: 5 }]);
    expect(parseFetchedSeries({ series: [{ day: today, value: 1 }] })).toEqual([{ day: today, entries: 1 }]);
    expect(() => parseFetchedSeries({ nope: 1 })).toThrow("bad_source_response");
    expect(() => parseFetchedSeries([{ day: "2026-13-01", value: 1 }])).toThrow("bad_source_response");
    expect(() => parseFetchedSeries([])).toThrow("bad_source_response");
  });
  it("fetch: ok JSON capped, redirect/error/oversize fail-closed", async () => {
    const ok = async () => new Response(JSON.stringify([{ day: today, value: 4 }]), { status: 200, headers: { "content-type": "application/json" } });
    const r = await fetchChartSource("https://api.example.com/series", ok as never);
    expect(r.points).toEqual([{ day: today, entries: 4 }]);
    await expect(fetchChartSource("https://api.example.com/series",
      (async () => new Response("", { status: 302, headers: { location: "https://evil.example.com" } })) as never))
      .rejects.toThrow("source_redirect_refused");
    await expect(fetchChartSource("https://api.example.com/series",
      (async () => new Response("x".repeat(300_000), { status: 200 })) as never))
      .rejects.toThrow("source_response_too_large");
  });
  it("backend fetch_source: own endpoint auto-fetched, others/no-endpoint refused", async () => {
    expect(UI_WHITELIST.chart).toContain("fetch_source");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ series: [{ day: today, value: 7 }] }), { status: 200 }));
    const chart = buildCockpitBackends(fakeEnv()).chart!;
    const r = await chart.fetch_source({ sid: "stablecoin" }, member) as any;
    expect(r).toMatchObject({ series: "source:stablecoin", total: 7, view_only: true, price: null, fetched: true });
    expect(r.points).toEqual([{ day: today, entries: 7 }]);
    expect(JSON.stringify(r)).not.toContain("api.example.com");
    await expect(chart.fetch_source({ sid: "theirs" }, member)).rejects.toThrow("source_not_found");
    await expect(chart.fetch_source({ sid: "noendpoint" }, member)).rejects.toThrow("source_endpoint_required");
  });
});

describe("chart-source-fetch 严格校验 (2026-12-24)", () => {
  it("url: port/映射IP/CGNAT/凭证变体/坏主机名全拒, 公网IP与443放行", () => {
    expect(validateSourceUrl("https://8.8.8.8/series")).toBe("https://8.8.8.8/series");
    expect(validateSourceUrl("https://api.example.com:443/v1?range=7d")).toContain("range=7d");
    for (const u of [
      "https://api.example.com:8443/v1", "https://100.64.0.1/x",
      "https://198.18.0.1/x", "https://192.0.2.1/x", "https://[::ffff:7f00:1]/x",
      "https://[fe90::1]/x", "https://[fd00::1]/x", "https://[2001:db8::1]/x",
      "https://api.example.com./x", "https://-api.example.com/x",
      "https://api_example.com/x", "https://api.example.123/x",
      "https://api.example.com/x?x-api-key=abc",
      "https://api.example.com/x?client_secret=abc",
      "https://api.example.com/x?refresh_token=abc",
      "https://api.example.com/x?signature=abc",
      " https://api.example.com/x", "https://api.example.com\\x",
      "https://printer.lan/x", 42, null, "",
    ]) expect(() => validateSourceUrl(u), String(u)).toThrow("bad_endpoint_url");
  });
  it("parse: 包装/点多字段与双值/年份越界整单拒", () => {
    expect(parseFetchedSeries({ points: [{ day: today, entries: 1 }] }))
      .toEqual([{ day: today, entries: 1 }]);
    for (const b of [
      { series: [{ day: today, value: 1 }], meta: {} },
      { series: [{ day: today, value: 1 }], data: [] },
      [{ day: today, value: 1, note: "x" }],
      [{ day: today, value: 1, entries: 2 }],
      [{ day: "1999-12-31", value: 1 }],
      [{ day: today, value: Number.MAX_SAFE_INTEGER + 1 }],
      [{ day: today }], [{ value: 1 }], "nope", 7, null,
    ]) expect(() => parseFetchedSeries(b)).toThrow("bad_source_response");
  });
  it("fetch: 非JSON类型/坏content-length拒, 读体失败fail-closed", async () => {
    await expect(fetchChartSource("https://api.example.com/s",
      (async () => new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } })) as never))
      .rejects.toThrow("bad_source_response");
    await expect(fetchChartSource("https://api.example.com/s",
      (async () => new Response("[]", { status: 200, headers: { "content-length": "abc" } })) as never))
      .rejects.toThrow("bad_source_response");
    await expect(fetchChartSource("https://api.example.com/s",
      (async () => ({ status: 200, ok: true, headers: new Headers(),
        text: async () => { throw new Error("boom"); } })) as never))
      .rejects.toThrow("source_unreachable");
  });
});
