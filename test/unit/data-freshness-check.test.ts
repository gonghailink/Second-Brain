import { describe, expect, it } from "vitest";
import { evaluateDataFreshness } from "../../src/lib/data-freshness-core";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-collection.js";
import { readFileSync } from "node:fs";
const D = 86400_000;
const NOW = 1766534400000;
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = (sources: any[]) =>
  ({
    DB: {
      prepare: () => ({
        bind() { return this; },
        async all() { return { results: sources }; },
        async first() { return null; },
        async run() { return { success: true }; },
      }),
    },
  }) as never;

describe("data freshness check per-source cadence (sellable=0)", () => {
  it("monthly source 20d old is fresh, not uniform-overdue", () => {
    const r = evaluateDataFreshness(
      [{ source: "imf-monthly", entries: 10, latest_at: NOW - 20 * D, expected_interval_days: 30 }],
      NOW,
    ) as any;
    expect(r.sources[0].state).toBe("fresh");
    expect(r.sources[0].age_ratio).toBeCloseTo(20 / 30, 5);
    expect(r.sources[0].next_due_at).toBe(NOW + 10 * D);
    expect(r.verdict).toBe("fresh");
    expect(r.acceptance).toBe("pass");
    expect(r.sellable).toBe(0);
    expect(r.ignition).toBe("commander_order_only");
  });
  it("daily source: grace, stale, overdue bands by ratio", () => {
    const r = evaluateDataFreshness(
      [
        { source: "a", entries: 1, latest_at: NOW - 1.2 * D, expected_interval_days: 1 },
        { source: "b", entries: 1, latest_at: NOW - 2 * D, expected_interval_days: 1 },
        { source: "c", entries: 1, latest_at: NOW - 4 * D, expected_interval_days: 1 },
        { source: "d", entries: 0, latest_at: null, expected_interval_days: 7 },
      ],
      NOW,
    ) as any;
    expect(r.sources.map((s: any) => s.state)).toEqual(["grace", "stale", "overdue", "no_data"]);
    expect(r.counts).toEqual({ fresh: 0, grace: 1, stale: 1, overdue: 1, no_data: 1 });
    expect(r.verdict).toBe("not_fresh");
    expect(r.acceptance).toBe("fail");
    expect(r.attention).toEqual(["c", "d"]);
    expect(r.worst_age_ratio).toBeCloseTo(4, 5);
  });
  it("garbage refused: bad interval, future latest, dup source", () => {
    expect(() => evaluateDataFreshness([{ source: "x", entries: 1, latest_at: NOW, expected_interval_days: 0 }], NOW)).toThrow();
    expect(() => evaluateDataFreshness([{ source: "x", entries: 1, latest_at: NOW + D, expected_interval_days: 1 }], NOW)).toThrow();
    expect(() => evaluateDataFreshness([
      { source: "x", entries: 1, latest_at: NOW, expected_interval_days: 1 },
      { source: "x", entries: 1, latest_at: NOW, expected_interval_days: 1 },
    ], NOW)).toThrow();
    expect(() => evaluateDataFreshness("no" as never, NOW)).toThrow();
  });
  it("backend freshness_check: caller cadence map, daily default labelled", async () => {
    const backends = buildCockpitBackendsBatch5(fakeEnv([
      { source: "imf-monthly", entries: 10, latest_at: Date.now() - 20 * D },
      { source: "daily-src", entries: 5, latest_at: Date.now() },
    ])) as any;
    const r = await backends.collection.freshness_check({ "imf-monthly": 30 }, { session: member });
    expect(r.scope).toBe("session_workspaces");
    expect(r.sellable).toBe(0);
    expect(r.basis).toBe("caller_cadence_or_daily_default");
    expect(r.cadence_defaulted).toEqual(["daily-src"]);
    expect(r.sources.find((s: any) => s.source === "imf-monthly").state).toBe("fresh");
    expect(UI_WHITELIST.collection).toContain("freshness_check");
    await expect(backends.collection.freshness_check({ "imf-monthly": -1 }, { session: member })).rejects.toThrow();
  });
  it("frontend validates/renders, bad pack refused, host wired", () => {
    const good = {
      ok: true, verdict: "fresh", acceptance: "pass", sellable: 0,
      ignition: "commander_order_only", scope: "session_workspaces",
      basis: "caller_cadence_or_daily_default", source_count: 1,
      counts: { fresh: 1, grace: 0, stale: 0, overdue: 0, no_data: 0 },
      attention: [], cadence_defaulted: [],
    };
    expect(client.renderFreshness(good)).toContain("数据新鲜度核查");
    expect(() => client.renderFreshness({ ...good, sellable: 1 })).toThrow();
    expect(() => client.renderFreshness({ ...good, counts: { ...good.counts, fresh: 2 } })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-freshness"');
  });
});
