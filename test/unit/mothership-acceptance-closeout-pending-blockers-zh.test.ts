import { describe, expect, it } from "vitest";
import { evaluateMothershipAcceptanceCloseout } from "../../src/lib/mothership-acceptance-closeout-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-acceptance-closeout.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("mothership acceptance closeout pending/blockers zh single source (price=null)", () => {
  it("backend passes through pending_zh/blocker_count/blockers_zh, frontend pins and renders", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-23" }) as any;
    expect(r.pending_zh).toEqual(["部署", "定价", "付费", "通话"]);
    expect(r.blocker_count).toBe(r.blockers.length);
    expect(r.blocker_count).toBeGreaterThanOrEqual(1);
    expect(r.blockers_zh).toBe(`部署阻断${r.blockers.length}项 · 全部开发完并经掌舵人点头前不部署`);
    const html = client.renderMothershipAcceptanceCloseout(r);
    expect(html).toContain("部署/定价/付费/通话");
    expect(html).toContain(r.blockers_zh);
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, pending_zh: ["部署"] })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, pending_zh: ["通话", "付费", "定价", "部署"] })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, blocker_count: 0 })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, blockers_zh: "无阻断" })).toThrow();
    const { pending_zh, ...noZh } = r;
    expect(() => client.validateMothershipAcceptanceCloseout(noZh)).toThrow();
    const { blockers_zh, ...noBlockersZh } = r;
    expect(() => client.validateMothershipAcceptanceCloseout(noBlockersZh)).toThrow();
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
});
