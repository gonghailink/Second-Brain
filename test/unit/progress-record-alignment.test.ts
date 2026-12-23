import { describe, expect, it } from "vitest";
import { evaluateProgressRecordAlignment, planProgressRecordAlignment } from "../../src/lib/progress-record-alignment-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/progress-record-alignment.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("progress record alignment 进展记录对齐核查 (price=null)", () => {
  it("record cross-checked vs final acceptance + deploy order/rollback, fresh", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressRecordAlignment(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.record_date).toBe("2026-12-23"); expect(r.age_days).toBe(0); expect(r.stale).toBe(false);
    expect(r.current_stage).toBe("cockpit_ui_membership"); expect(r.next_stage).toBe("ui_membership");
    expect(r.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["record_aligned", "final_acceptance_pending_matches", "current_stage_matches_deploy_order", "deployment_pending_matches_rollback", "income_pending_matches_order", "organs_semantics_declared", "record_fresh", "price_null_not_deployed"]) expect(names).toContain(n);
  });
  it("stale record flips aligned=false, garbage today throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateProgressRecordAlignment(b, { today: "2026-12-26" }) as any;
    expect(stale.age_days).toBe(3); expect(stale.stale).toBe(true); expect(stale.aligned).toBe(false);
    expect(stale.checks.find((c: any) => c.name === "record_fresh").pass).toBe(false);
    expect(() => evaluateProgressRecordAlignment(b, { today: "tomorrow" })).toThrow();
    expect(() => evaluateProgressRecordAlignment(b, { today: "2026-12-22" })).toThrow();
    expect(planProgressRecordAlignment(b, "2026-12-24").aligned).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("progress_record_alignment");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].progress_record_alignment(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.record_date).toBe("2026-12-23");
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressRecordAlignment(b, { today: "2026-12-23" }) as any;
    expect(client.renderProgressRecordAlignment(r)).toContain("进展记录对齐核查");
    expect(() => client.validateProgressRecordAlignment({ ...r, price: 1 })).toThrow();
    expect(() => client.validateProgressRecordAlignment({ ...r, deployed: true })).toThrow();
    expect(() => client.validateProgressRecordAlignment({ ...r, stale: true })).toThrow();
    expect(() => client.validateProgressRecordAlignment({ ...r, current_stage: "deployment" })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="progress-record-alignment"');
    expect(html).toContain('src="js/progress-record-alignment.js" defer');
  });
});
