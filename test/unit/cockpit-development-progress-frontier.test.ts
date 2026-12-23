import { describe, expect, it } from "vitest";
import { planDevelopmentProgress } from "../../src/lib/development-progress-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-development-progress.js";

// Counts + summary say how many stages are in progress, but never
// WHICH stages are the current frontier nor which unfinished stages
// block deployment — consumers must rescan rows and rebuild the
// names, drifting from the 骨架→器官→UI+会员→部署 order rule.
describe("development progress frontier single source (price=null)", () => {
  it("backend derives current stages + deployment blockers zh", () => {
    const r = planDevelopmentProgress() as any;
    expect(r.current_stage_keys).toEqual(["organs", "cockpit_ui", "public_membership"]);
    expect(r.current_stages_zh).toBe("器官、驾驶舱UI、公共会员");
    expect(r.deployment_blocker_keys).toEqual(["organs", "cockpit_ui", "public_membership"]);
    expect(r.deployment_blockers_zh).toBe("器官、驾驶舱UI、公共会员");
    expect(r.frontier_zh).toBe("当前进行中：器官、驾驶舱UI、公共会员；部署前置未成：器官、驾驶舱UI、公共会员");
    expect(r.price).toBeNull();
    expect(r.deployed).toBe(false);
  });
  it("frontend pins frontier fail-closed and renders it", () => {
    const r = planDevelopmentProgress() as any;
    const html = client.renderDevelopmentProgress(r);
    expect(html).toContain(r.frontier_zh);
    expect(() => client.validateDevelopmentProgress({ ...r, current_stage_keys: ["organs"] })).toThrow();
    expect(() => client.validateDevelopmentProgress({ ...r, deployment_blocker_keys: [] })).toThrow();
    expect(() => client.validateDevelopmentProgress({ ...r, frontier_zh: "当前进行中：无；部署前置未成：无" })).toThrow();
    expect(() => client.validateDevelopmentProgress({ ...r, current_stages_zh: "器官" })).toThrow();
  });
});
