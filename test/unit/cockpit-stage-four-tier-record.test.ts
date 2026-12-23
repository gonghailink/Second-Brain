import { describe, expect, it } from "vitest";
import { planDevelopmentProgress } from "../../src/lib/development-progress-core";
import { planDevelopmentProgressRecord } from "../../src/lib/development-progress-record-core";
import { planCockpitFinishRecord } from "../../src/lib/cockpit-finish-record-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
// 四档定版 (掌舵人 2026-12-23 16:04, CMD061) superseded 三档:
// stage faces must name the current four tiers, never claim 三档套餐.
describe("cockpit stage records name current four tiers (price=null)", () => {
  it("development progress stage note is four-tier", () => {
    const r = planDevelopmentProgress() as any;
    const note = r.stages.find((s: any) => s.key === "public_membership").note_zh;
    expect(note).not.toContain("三档");
    expect(note).toContain("四档");
    expect(r.checks.find((c: any) => c.name === "package_four_tiers_current")?.pass).toBe(true);
    expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
  it("development progress record summary is four-tier", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planDevelopmentProgressRecord(b) as any;
    const s = r.stages.find((x: any) => x.key === "cockpit_ui_membership");
    expect(s.summary_zh).not.toContain("三档");
    expect(s.summary_zh).toContain("四档");
    expect(r.checks.find((c: any) => c.name === "package_four_tiers_current")?.pass).toBe(true);
    expect(r.aligned).toBe(true); expect(r.price).toBeNull();
  });
  it("cockpit finish record package entry is four-tier", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planCockpitFinishRecord(b) as any;
    const e = r.entries.find((x: any) => x.key === "package_record_aligned");
    expect(e.ruling_zh).not.toContain("三档套餐");
    expect(e.ruling_zh).toContain("四档");
    expect(r.checks.find((c: any) => c.name === "package_four_tiers_current")?.pass).toBe(true);
    expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
});
