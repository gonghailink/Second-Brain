import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentClose } from "../../src/lib/all-development-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/all-development-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development close pending/blockers zh single source (price=null)", () => {
  it("backend derives pending_zh/blocker_count/blockers_zh, frontend pins and renders", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentClose(b, { today: "2026-12-23" }) as any;
    expect(r.pending_zh).toEqual(["部署", "定价", "付费", "通话"]);
    expect(r.blocker_count).toBe(r.blockers.length);
    expect(r.blocker_count).toBeGreaterThanOrEqual(1);
    expect(r.blockers_zh).toBe(`部署阻断${r.blockers.length}项 · 全部开发完并经掌舵人点头前不部署`);
    const html = client.renderAllDevelopmentClose(r);
    expect(html).toContain("部署/定价/付费/通话");
    expect(html).toContain(r.blockers_zh);
    // tampered zh / count / claimed-no-blockers rejected fail-closed
    expect(() => client.validateAllDevelopmentClose({ ...r, pending_zh: ["部署"] })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, pending_zh: ["通话", "付费", "定价", "部署"] })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, blocker_count: 0 })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, blockers_zh: "无阻断" })).toThrow();
    const { pending_zh, ...noZh } = r;
    expect(() => client.validateAllDevelopmentClose(noZh)).toThrow();
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
});
