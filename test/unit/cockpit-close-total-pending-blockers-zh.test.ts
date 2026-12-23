import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseTotalAcceptance } from "../../src/lib/cockpit-close-total-acceptance-core";
import { evaluateCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit close total pending/blockers zh 待办阻断中文单源 (price=null)", () => {
  it("backend carries pending_zh + blocker_count/blockers_zh from closing stage, frontend pins and renders from backend", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stage = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    const r = evaluateCockpitCloseTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.pending_zh).toEqual(["部署", "定价", "付费", "通话"]);
    expect(r.pending_zh).toEqual(stage.pending_zh);
    expect(r.pending_zh.length).toBe(r.pending_count);
    expect(r.blocker_count).toBe(r.blockers.length);
    expect(r.blocker_count).toBe(stage.blocker_count);
    expect(r.blockers_zh).toBe(stage.blockers_zh);
    expect(r.blockers_zh).toContain("全部开发完并经掌舵人点头前不部署");
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
    const html = client.renderCockpitCloseTotalAcceptance(r);
    expect(html).toContain("待掌舵人 4 件（部署/定价/付费/通话）");
    expect(html).toContain(r.blockers_zh);
    expect(() => client.validateCockpitCloseTotalAcceptance({ ...r, pending_zh: ["通话", "付费", "定价", "部署"] })).toThrow();
    expect(() => client.validateCockpitCloseTotalAcceptance({ ...r, blocker_count: 9999 })).toThrow();
    expect(() => client.validateCockpitCloseTotalAcceptance({ ...r, blockers_zh: "无阻断，可部署" })).toThrow();
    const { pending_zh, ...noZh } = r;
    expect(() => client.validateCockpitCloseTotalAcceptance(noZh)).toThrow();
    const { blockers_zh, ...noBlockersZh } = r;
    expect(() => client.validateCockpitCloseTotalAcceptance(noBlockersZh)).toThrow();
  });
});
