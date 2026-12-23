import { describe, expect, it } from "vitest";
import { evaluateCollectionCadence } from "../../src/lib/collection-cadence-core";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-collection.js";
import { readFileSync } from "node:fs";
const D = 86400_000;
const NOW = 1766534400000; // fixed instant
const day = (ago: number) => NOW - ago * D;
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
// Backend issues two scoped queries: catalogue sources, then day buckets.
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

describe("collection run-cadence check (sellable=0)", () => {
  it("daily-active source over 14d window = steady pass", () => {
    const days = Array.from({ length: 14 }, (_, i) => day(i));
    const r = evaluateCollectionCadence(
      [{ source: "unctad", active_at: days }], NOW,
    ) as any;
    expect(r.verdict).toBe("steady");
    expect(r.acceptance).toBe("pass");
    expect(r.sellable).toBe(0);
    expect(r.ignition).toBe("commander_order_only");
    expect(r.basis).toBe("entry_day_proxy");
    expect(r.window_days).toBe(14);
    expect(r.sources[0].active_days).toBe(14);
    expect(r.sources[0].coverage).toBe(1);
    expect(r.sources[0].longest_gap_days).toBe(0);
    expect(r.sources[0].current_streak_days).toBe(14);
  });
  it("gap + recent silence degrades / fails honestly", () => {
    // Active 13..8 days ago, silent since: last 8d ago, gap 8.
    const silent = evaluateCollectionCadence(
      [{ source: "a", active_at: [day(13), day(12), day(11), day(10), day(9), day(8)] }],
      NOW,
    ) as any;
    expect(silent.sources[0].state).toBe("not_steady");
    expect(silent.sources[0].last_active_age_days).toBe(8);
    expect(silent.verdict).toBe("not_steady");
    expect(silent.acceptance).toBe("fail");
    // Mostly daily, one 2-day hole, active today: degraded not pass.
    const hole = evaluateCollectionCadence(
      [{ source: "b", active_at: [0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(day) }],
      NOW,
    ) as any;
    expect(hole.sources[0].longest_gap_days).toBe(2);
    expect(hole.sources[0].state).toBe("degraded");
    expect(hole.verdict).toBe("degraded");
    const empty = evaluateCollectionCadence([], NOW) as any;
    expect(empty.verdict).toBe("no_sources");
    expect(empty.acceptance).toBe("fail");
    const nodata = evaluateCollectionCadence(
      [{ source: "c", active_at: [] }], NOW,
    ) as any;
    expect(nodata.sources[0].state).toBe("no_data");
    expect(nodata.verdict).toBe("not_steady");
  });
  it("same-day duplicates dedupe, out-of-window ignored, garbage refused", () => {
    const r = evaluateCollectionCadence(
      [{ source: "a", active_at: [NOW, NOW, day(30)] }], NOW,
    ) as any;
    expect(r.sources[0].active_days).toBe(1);
    expect(() =>
      evaluateCollectionCadence([{ source: "", active_at: [] }], NOW),
    ).toThrow();
    expect(() =>
      evaluateCollectionCadence([{ source: "a", active_at: [NOW + D] }], NOW),
    ).toThrow();
    expect(() =>
      evaluateCollectionCadence([{ source: "a", active_at: ["x" as never] }], NOW),
    ).toThrow();
    expect(() => evaluateCollectionCadence("x" as never, NOW)).toThrow();
  });
  it("backend whitelisted run_cadence from scoped day buckets", async () => {
    expect(UI_WHITELIST["collection"]).toContain("run_cadence");
    const todayIdx = Math.floor(Date.now() / D);
    const buckets = Array.from({ length: 14 }, (_, i) => ({
      source: "unctad", day_idx: todayIdx - i, entries: 3,
    }));
    const b = buildCockpitBackendsBatch5(
      fakeEnv([{ source: "unctad" }, { source: "ghost" }], buckets),
    ) as any;
    const r = await b.collection.run_cadence({ session: member });
    expect(r.scope).toBe("session_workspaces");
    expect(r.sellable).toBe(0);
    // ghost has no active days in window -> honest not_steady.
    expect(r.verdict).toBe("not_steady");
    expect(r.counts).toEqual({ steady: 1, degraded: 0, not_steady: 0, no_data: 1 });
  });
  it("frontend fail-closed and index wired", () => {
    const days = Array.from({ length: 14 }, (_, i) => day(i));
    const r = evaluateCollectionCadence(
      [{ source: "unctad", active_at: days }], NOW,
    ) as any;
    const ok = { ...r, scope: "session_workspaces" };
    expect(client.renderCadence(ok)).toContain("采集节律");
    expect(() => client.validateCadence({ ...ok, sellable: 1 })).toThrow();
    expect(() => client.validateCadence({ ...ok, scope: "all" })).toThrow();
    expect(() =>
      client.validateCadence({ ...ok, counts: { steady: 9, degraded: 0, not_steady: 0, no_data: 0 } }),
    ).toThrow();
    expect(() =>
      client.validateCadence({ ...ok, basis: "collector_log" }),
    ).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-cadence"');
  });
});
