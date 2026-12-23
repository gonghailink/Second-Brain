import { describe, expect, it } from "vitest";
import { evaluateCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-closing-stage-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit closing stage blockers zh 部署阻断具名 (price=null)", () => {
  it("backend derives blocker count + zh, frontend pins and renders", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.blocker_count).toBe(r.blockers.length);
    expect(r.blocker_count).toBeGreaterThanOrEqual(1);
    expect(r.blockers_zh).toBe(`部署阻断${r.blocker_count}项 · 全部开发完并经掌舵人点头前不部署`);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
    const html = client.renderCockpitClosingStageAcceptance(r);
    expect(html).toContain(r.blockers_zh);
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, blocker_count: r.blocker_count + 1 })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, blockers_zh: "无阻断可部署" })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, blockers: [] })).toThrow();
  });
});
