import { describe, expect, it } from "vitest";
import { planDevelopmentProgressRecord } from "../../src/lib/development-progress-record-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/development-progress-record.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("development progress record 开发进展总记录 (price=null)", () => {
  it("five stages in order, deploy/income pending reserved, never skip", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planDevelopmentProgressRecord(b) as any;
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.record_date).toBe("2026-12-23");
    expect(r.stages.map((s: any) => s.key)).toEqual(["skeleton", "organs", "cockpit_ui_membership", "deployment", "income"]);
    expect(r.stages.map((s: any) => s.status)).toEqual(["done", "in_progress", "in_progress", "pending_reserved", "pending_reserved"]);
    expect(r.stages.every((s: any) => s.date && s.summary_zh && s.evidence)).toBe(true);
    expect(r.current_stage).toBe("cockpit_ui_membership");
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("development_progress_record");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].development_progress_record(member);
    expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planDevelopmentProgressRecord(b) as any;
    expect(client.renderDevelopmentProgressRecord(r)).toContain("开发进展总记录");
    expect(() => client.validateDevelopmentProgressRecord({ ...r, price: 1 })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, deployed: true })).toThrow();
    expect(() => client.validateDevelopmentProgressRecord({ ...r, stages: r.stages.map((s: any) => s.key === "deployment" ? { ...s, status: "done" } : s) })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="development-progress-record"');
    expect(html).toContain('src="js/development-progress-record.js" defer');
  });
});
