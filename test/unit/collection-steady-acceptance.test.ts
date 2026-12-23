import { describe, expect, it } from "vitest";
import { evaluateCollectionSteady } from "../../src/lib/collection-steady-core";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-collection.js";
import { readFileSync } from "node:fs";
const H = 3600_000, NOW = 1766534400000;
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = (rows: any[]) => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: rows }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("collection steady-run acceptance (sellable=0)", () => {
  it("all fresh within 36h = steady pass", () => {
    const r = evaluateCollectionSteady([
      { source: "unctad", entries: 12, latest_at: NOW - 2 * H },
      { source: "bls", entries: 3, latest_at: NOW - 35 * H },
    ], NOW) as any;
    expect(r.verdict).toBe("steady"); expect(r.acceptance).toBe("pass");
    expect(r.counts).toEqual({ fresh: 2, stale: 0, overdue: 0, no_data: 0 });
    expect(r.sellable).toBe(0); expect(r.ignition).toBe("commander_order_only");
    expect(r.total_entries).toBe(15);
  });
  it("stale degrades, overdue/no-data fails, empty honest", () => {
    const stale = evaluateCollectionSteady([{ source: "a", entries: 1, latest_at: NOW - 72 * H }], NOW) as any;
    expect(stale.verdict).toBe("degraded"); expect(stale.acceptance).toBe("fail");
    const over = evaluateCollectionSteady([
      { source: "a", entries: 1, latest_at: NOW - 200 * H },
      { source: "b", entries: 0, latest_at: null },
    ], NOW) as any;
    expect(over.verdict).toBe("not_steady");
    expect(over.counts).toEqual({ fresh: 0, stale: 0, overdue: 1, no_data: 1 });
    const empty = evaluateCollectionSteady([], NOW) as any;
    expect(empty.verdict).toBe("no_sources"); expect(empty.acceptance).toBe("fail");
  });
  it("garbage refused", () => {
    expect(() => evaluateCollectionSteady([{ source: "", entries: 1, latest_at: NOW }], NOW)).toThrow();
    expect(() => evaluateCollectionSteady([{ source: "a", entries: -1, latest_at: NOW }], NOW)).toThrow();
    expect(() => evaluateCollectionSteady([{ source: "a", entries: 1, latest_at: NOW + 999 * H }], NOW)).toThrow();
    expect(() => evaluateCollectionSteady("x" as never, NOW)).toThrow();
  });
  it("backend whitelisted steady_acceptance from real rows", async () => {
    expect(UI_WHITELIST["collection"]).toContain("steady_acceptance");
    const b = buildCockpitBackendsBatch5(fakeEnv([{ source: "unctad", entries: 5, latest_at: Date.now() - H }])) as any;
    const r = await b.collection.steady_acceptance({ session: member });
    expect(r.verdict).toBe("steady"); expect(r.sellable).toBe(0); expect(r.scope).toBe("session_workspaces");
  });
  it("frontend fail-closed and index wired", () => {
    const r = evaluateCollectionSteady([{ source: "unctad", entries: 5, latest_at: NOW - H }], NOW) as any;
    expect(client.renderSteady({ ...r, scope: "session_workspaces" })).toContain("采集稳跑");
    expect(() => client.validateSteady({ ...r, scope: "session_workspaces", sellable: 1 })).toThrow();
    expect(() => client.validateSteady({ ...r, scope: "all" })).toThrow();
    expect(() => client.validateSteady({ ...r, scope: "session_workspaces", counts: { fresh: 9, stale: 0, overdue: 0, no_data: 0 } })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-steady"');
  });
});
