import { describe, expect, it } from "vitest";
import { planDevelopmentProgressRecord } from "../../src/lib/development-progress-record-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/development-progress-record.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("development progress record status zh 开发进展总记录状态中文单源 (price=null)", () => {
  it("backend derives status_zh, counts, summary, current and deployment blockers", () => {
    const r = planDevelopmentProgressRecord(buildCockpitBackends(fakeEnv()) as any) as any;
    expect(r.stages.map((s: any) => s.status_zh)).toEqual(["已成", "进行中", "进行中", "待掌舵人", "待掌舵人"]);
    expect(r.stages.map((s: any) => s.label_zh)).toEqual(["骨架", "器官", "驾驶舱UI+公共会员收尾", "部署", "开收入"]);
    expect([r.done_count, r.in_progress_count, r.pending_count]).toEqual([1, 2, 2]);
    expect(r.summary_zh).toBe("已成 1 / 进行中 2 / 待掌舵人 2");
    expect(r.current_stage_zh).toBe("驾驶舱UI+公共会员收尾");
    expect(r.deployment_blocker_keys).toEqual(["organs", "cockpit_ui_membership"]);
    expect(r.deployment_blockers_zh).toBe("器官、驾驶舱UI+公共会员收尾");
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
  it("frontend pins backend names fail-closed and renders them", () => {
    const r = planDevelopmentProgressRecord(buildCockpitBackends(fakeEnv()) as any) as any;
    const html = client.renderDevelopmentProgressRecord(r);
    expect(html).toContain("已成 1 / 进行中 2 / 待掌舵人 2");
    expect(html).toContain("部署前置未成：器官、驾驶舱UI+公共会员收尾");
    expect(() => client.validateDevelopmentProgressRecord({ ...r, done_count: 5 })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, summary_zh: "已成 5 / 进行中 0 / 待掌舵人 0" })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, deployment_blockers_zh: "无" })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, stages: r.stages.map((s: any) => s.key === "deployment" ? { ...s, status_zh: "已成" } : s) })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, current_stage_zh: "部署" })).toThrow();
  });
});
