import { describe, expect, it } from "vitest";
import { evaluateDataRhythm } from "../../src/lib/data-rhythm-core";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-collection.js";
import { readFileSync } from "node:fs";
const D = 86400_000;
const NOW = 1766534400000; // day-aligned
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = (rows: any[]) =>
  ({
    DB: {
      prepare: () => ({
        bind() { return this; },
        async all() { return { results: rows }; },
        async first() { return null; },
        async run() { return { success: true }; },
      }),
    },
  }) as never;

describe("data rhythm check per-source interval (sellable=0)", () => {
  it("monthly source on its own rhythm passes, not uniform-daily fail", () => {
    const r = evaluateDataRhythm(
      [{
        source: "imf-monthly", entries: 30, latest_at: NOW,
        active_at: [NOW - 60 * D, NOW - 30 * D, NOW],
        expected_interval_days: 30,
      }],
      NOW,
    ) as any;
    expect(r.sources[0].freshness).toBe("fresh");
    expect(r.sources[0].rhythm).toBe("steady");
    expect(r.sources[0].expected_active_days).toBe(3);
    expect(r.sources[0].combined).toBe("pass");
    expect(r.verdict).toBe("steady");
    expect(r.acceptance).toBe("pass");
    expect(r.sellable).toBe(0);
    expect(r.ignition).toBe("commander_order_only");
    expect(r.basis).toBe("entry_day_proxy");
  });
  it("daily bursty + weekly stale named as mismatches, fail", () => {
    const daily = Array.from({ length: 5 }, (_, i) => NOW - i * D);
    const r = evaluateDataRhythm(
      [
        { source: "bursty", entries: 50, latest_at: NOW, active_at: daily, expected_interval_days: 1 },
        {
          source: "weekly-stale", entries: 20, latest_at: NOW - 20 * D,
          active_at: [NOW - 83 * D, NOW - 76 * D, NOW - 69 * D, NOW - 62 * D, NOW - 55 * D, NOW - 48 * D, NOW - 41 * D, NOW - 34 * D, NOW - 27 * D, NOW - 20 * D],
          expected_interval_days: 7,
        },
        { source: "empty", entries: 0, latest_at: null, active_at: [], expected_interval_days: 7 },
      ],
      NOW,
    ) as any;
    expect(r.sources.map((s: any) => s.combined)).toEqual(["fail", "degraded", "fail"]);
    expect(r.sources[1].freshness).toBe("stale");
    expect(r.mismatches).toContainEqual({ source: "bursty", kind: "fresh_but_bursty" });
    expect(r.verdict).toBe("not_steady");
    expect(r.acceptance).toBe("fail");
    expect(r.attention).toEqual(["bursty", "empty"]);
  });
  it("garbage refused: bad interval, future active, dup, bad window", () => {
    const base = { source: "x", entries: 1, latest_at: NOW, active_at: [NOW], expected_interval_days: 1 };
    expect(() => evaluateDataRhythm([{ ...base, expected_interval_days: 0 }], NOW)).toThrow();
    expect(() => evaluateDataRhythm([{ ...base, active_at: [NOW + D] }], NOW)).toThrow();
    expect(() => evaluateDataRhythm([base, base], NOW)).toThrow();
    expect(() => evaluateDataRhythm([base], NOW, 3)).toThrow();
    expect(() => evaluateDataRhythm("no" as never, NOW)).toThrow();
  });
  it("backend data_rhythm: caller cadence map, daily default labelled", async () => {
    const now = Date.now();
    const backends = buildCockpitBackendsBatch5(fakeEnv([
      { source: "imf-monthly", entries: 30, latest_at: now, day_idx: Math.floor(now / D) },
    ])) as any;
    const r = await backends.collection.data_rhythm({ "imf-monthly": 30 }, { session: member });
    expect(r.scope).toBe("session_workspaces");
    expect(r.sellable).toBe(0);
    expect(r.basis).toBe("entry_day_proxy");
    expect(r.cadence_defaulted).toEqual([]);
    expect(UI_WHITELIST.collection).toContain("data_rhythm");
    await expect(backends.collection.data_rhythm({ "imf-monthly": -1 }, { session: member })).rejects.toThrow();
  });
  it("frontend validates/renders, bad pack refused, host wired", () => {
    const good = {
      ok: true, verdict: "steady", acceptance: "pass", sellable: 0,
      ignition: "commander_order_only", scope: "session_workspaces",
      basis: "entry_day_proxy", window_days: 90, source_count: 1,
      counts: { pass: 1, degraded: 0, fail: 0 },
      mismatches: [], attention: [], cadence_defaulted: [],
    };
    expect(client.renderDataRhythm(good)).toContain("数据节律核查");
    expect(() => client.renderDataRhythm({ ...good, sellable: 1 })).toThrow();
    expect(() => client.renderDataRhythm({ ...good, counts: { ...good.counts, pass: 2 } })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-data-rhythm"');
  });
});
