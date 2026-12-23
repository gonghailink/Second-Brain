import { describe, expect, it } from "vitest";
import { evaluateCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-closing-stage-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit closing stage pending zh 待办中文名单源 (price=null)", () => {
  it("backend derives pending_zh aligned with pending, frontend pins and renders from backend", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.pending_zh).toEqual(["部署", "定价", "付费", "通话"]);
    expect(r.pending_zh.length).toBe(r.pending_count);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
    const html = client.renderCockpitClosingStageAcceptance(r);
    expect(html).toContain("待掌舵人 4 件（部署/定价/付费/通话）");
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, pending_zh: ["部署", "定价", "付费"] })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, pending_zh: ["通话", "付费", "定价", "部署"] })).toThrow();
    const { pending_zh, ...noZh } = r;
    expect(() => client.validateCockpitClosingStageAcceptance(noZh)).toThrow();
  });
});
