import { describe, expect, it } from "vitest";
import { evaluateCollectionRhythm } from "../../src/lib/collection-rhythm-acceptance-core";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-collection.js";
import { readFileSync } from "node:fs";
const D = 86400_000;
const NOW = 1766534400000;
const day = (ago: number) => NOW - ago * D;
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const daily = Array.from({ length: 14 }, (_, i) => day(i));
const fakeEnv = (sources: any[], buckets: any[]) =>
  ({
    DB: {
      prepare: (sql: string) => ({
        bind() { return this; },
        async all() {
          return { results: sql.includes("day_idx") ? buckets : sources };
        },
        async first() { return null; },
        async run() { return { success: true }; },
      }),
    },
  }) as never;

describe("collection rhythm acceptance (sellable=0)", () => {
  it("fresh + daily rhythm = pass, sellable 0", () => {
    const r = evaluateCollectionRhythm(
      [{ source: "unctad", entries: 42, latest_at: NOW, active_at: daily }],
      NOW,
    ) as any;
    expect(r.verdict).toBe("steady");
    expect(r.acceptance).toBe("pass");
    expect(r.sellable).toBe(0);
    expect(r.ignition).toBe("commander_order_only");
    expect(r.basis).toBe("entry_day_proxy");
    expect(r.counts).toEqual({ pass: 1, degraded: 0, fail: 0 });
    expect(r.mismatches).toEqual([]);
    expect(r.sources[0].combined).toBe("pass");
  });
  it("fresh but bursty fails honestly with mismatch", () => {
    const r = evaluateCollectionRhythm(
      [{ source: "burst", entries: 9, latest_at: NOW, active_at: [NOW] }],
      NOW,
    ) as any;
    expect(r.sources[0].freshness).toBe("fresh");
    expect(r.sources[0].rhythm).toBe("not_steady");
    expect(r.sources[0].combined).toBe("fail");
    expect(r.mismatches).toContainEqual({ source: "burst", kind: "fresh_but_bursty" });
    expect(r.verdict).toBe("not_steady");
    expect(r.acceptance).toBe("fail");
  });
  it("hole degrades, empty/no-data fail, garbage refused", () => {
    const hole = evaluateCollectionRhythm(
      [{
        source: "b", entries: 12, latest_at: NOW,
        active_at: [0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(day),
      }],
      NOW,
    ) as any;
    expect(hole.sources[0].combined).toBe("degraded");
    expect(hole.verdict).toBe("degraded");
    expect(hole.acceptance).toBe("fail");
    const empty = evaluateCollectionRhythm([], NOW) as any;
    expect(empty.verdict).toBe("no_sources");
    expect(empty.acceptance).toBe("fail");
    const nodata = evaluateCollectionRhythm(
      [{ source: "c", entries: 0, latest_at: null, active_at: [] }], NOW,
    ) as any;
    expect(nodata.sources[0].combined).toBe("fail");
    expect(() =>
      evaluateCollectionRhythm(
        [{ source: "a", entries: -1, latest_at: NOW, active_at: [] }], NOW,
      ),
    ).toThrow();
    expect(() =>
      evaluateCollectionRhythm(
        [{ source: "a", entries: 1, latest_at: NOW, active_at: [NOW + D] }], NOW,
      ),
    ).toThrow();
    expect(() => evaluateCollectionRhythm("x" as never, NOW)).toThrow();
  });
  it("backend whitelisted rhythm_acceptance merges scoped rows", async () => {
    expect(UI_WHITELIST["collection"]).toContain("rhythm_acceptance");
    const todayIdx = Math.floor(Date.now() / D);
    const buckets = Array.from({ length: 14 }, (_, i) => ({
      source: "unctad", day_idx: todayIdx - i, entries: 3,
    }));
    const b = buildCockpitBackendsBatch5(
      fakeEnv(
        [
          { source: "unctad", entries: 42, latest_at: Date.now() },
          { source: "ghost", entries: 5, latest_at: Date.now() - 30 * D },
        ],
        buckets,
      ),
    ) as any;
    const r = await b.collection.rhythm_acceptance({ session: member });
    expect(r.scope).toBe("session_workspaces");
    expect(r.sellable).toBe(0);
    expect(r.verdict).toBe("not_steady");
    expect(r.counts).toEqual({ pass: 1, degraded: 0, fail: 1 });
  });
  it("frontend fail-closed and index wired", () => {
    const r = evaluateCollectionRhythm(
      [{ source: "unctad", entries: 42, latest_at: NOW, active_at: daily }],
      NOW,
    ) as any;
    const ok = { ...r, scope: "session_workspaces" };
    expect(client.renderRhythm(ok)).toContain("采集节律验收");
    expect(() => client.validateRhythm({ ...ok, sellable: 1 })).toThrow();
    expect(() => client.validateRhythm({ ...ok, scope: "all" })).toThrow();
    expect(() =>
      client.validateRhythm({ ...ok, counts: { pass: 9, degraded: 0, fail: 0 } }),
    ).toThrow();
    expect(() =>
      client.validateRhythm({ ...ok, basis: "collector_log" }),
    ).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-rhythm"');
  });
});
