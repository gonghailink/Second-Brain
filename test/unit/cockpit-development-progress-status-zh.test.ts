import { describe, expect, it } from "vitest";
import { planDevelopmentProgress } from "../../src/lib/development-progress-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-development-progress.js";

// Stage status Chinese must be a backend single source: the client
// mapped status->zh itself and never reconciled the three counts
// against the stage rows, so a payload could claim 已成6 while the
// rows still show deployment/income pending_reserved.
describe("development progress status zh single source (price=null)", () => {
  it("backend derives status_zh per stage + summary_zh from counts", () => {
    const r = planDevelopmentProgress() as any;
    expect(r.stages.map((s: any) => s.status_zh)).toEqual([
      "已成", "进行中", "进行中", "进行中", "待掌舵人", "待掌舵人",
    ]);
    expect(r.done_count + r.in_progress_count + r.pending_count).toBe(r.stages.length);
    expect(r.summary_zh).toBe(
      `已成 ${r.done_count} / 进行中 ${r.in_progress_count} / 待掌舵人 ${r.pending_count}`,
    );
    expect(r.price).toBeNull();
    expect(r.deployed).toBe(false);
  });
  it("frontend pins status_zh, counts and summary fail-closed", () => {
    const r = planDevelopmentProgress() as any;
    const html = client.renderDevelopmentProgress(r);
    expect(html).toContain(r.summary_zh);
    expect(html).toContain("待掌舵人");
    expect(() => client.validateDevelopmentProgress({ ...r, done_count: 6, in_progress_count: 0, pending_count: 0 })).toThrow();
    expect(() => client.validateDevelopmentProgress({
      ...r,
      stages: r.stages.map((s: any) => s.key === "deployment" ? { ...s, status_zh: "已成" } : s),
    })).toThrow();
    expect(() => client.validateDevelopmentProgress({ ...r, summary_zh: "已成 6 / 进行中 0 / 待掌舵人 0" })).toThrow();
    expect(() => client.validateDevelopmentProgress({
      ...r,
      checks: r.checks.map((c: any, i: number) => i === 0 ? { ...c, name: "bogus_check" } : c),
    })).toThrow();
  });
});
