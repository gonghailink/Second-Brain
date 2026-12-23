import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentClose } from "../../src/lib/all-development-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/all-development-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development close exact shape 全部开发收尾面前端精确形状 (price=null)", () => {
  it("ghost keys, inflated settled, drifted date, fake blockers, check ghost keys rejected", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentClose(b, { today: "2026-12-23" }) as any;
    expect(r.close_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(client.renderAllDevelopmentClose(r)).toContain("全部开发收尾核查");
    expect(() => client.validateAllDevelopmentClose({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, settled_count: 9999 })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, record_date: "2026-01-01" })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, blockers: ["fake blocker"], blocker_count: 1, blockers_zh: "部署阻断1项 · 全部开发完并经掌舵人点头前不部署" })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, blockers: [...r.blockers, r.blockers[0]], blocker_count: r.blockers.length + 1, blockers_zh: `部署阻断${r.blockers.length + 1}项 · 全部开发完并经掌舵人点头前不部署` })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, checks: r.checks.map((c: any, i: number) => i === 0 ? { ...c, extra: 1 } : c) })).toThrow();
  });
});
