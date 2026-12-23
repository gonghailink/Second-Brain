import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { evaluateCockpitCloseTotalAcceptance } from "../../src/lib/cockpit-close-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit close grand pending/blockers zh 待办阻断中文单源 (price=null)", () => {
  it("backend carries pending_zh + blocker_count/blockers_zh from close total, frontend pins and renders from backend", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const total = evaluateCockpitCloseTotalAcceptance(b, { today: "2026-12-23" }) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.pending_zh).toEqual(["部署", "定价", "付费", "通话"]);
    expect(r.pending_zh).toEqual(total.pending_zh);
    expect(r.pending_zh.length).toBe(r.pending.length);
    expect(r.blockers).toEqual(total.blockers);
    expect(r.blocker_count).toBe(r.blockers.length);
    expect(r.blocker_count).toBe(total.blocker_count);
    expect(r.blockers_zh).toBe(total.blockers_zh);
    expect(r.blockers_zh).toContain("全部开发完并经掌舵人点头前不部署");
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
    const html = client.renderCockpitCloseGrandAcceptance(r);
    expect(html).toContain("待掌舵人 4 件（部署/定价/付费/通话）");
    expect(html).toContain(r.blockers_zh);
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, pending_zh: ["通话", "付费", "定价", "部署"] })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, blocker_count: 9999 })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, blockers_zh: "无阻断，可部署" })).toThrow();
    const { pending_zh, ...noZh } = r;
    expect(() => client.validateCockpitCloseGrandAcceptance(noZh)).toThrow();
    const { blockers_zh, ...noBlockersZh } = r;
    expect(() => client.validateCockpitCloseGrandAcceptance(noBlockersZh)).toThrow();
  });
});
