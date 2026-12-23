import { describe, expect, it } from "vitest";
import { evaluateProgressRecordAcceptance } from "../../src/lib/progress-record-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-progress-record-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("progress record acceptance 进展记录验收 (price=null)", () => {
  it("six-stage membership face accepted against five-stage record + alignment + package record", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressRecordAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.deployed).toBe(false); expect(r.sellable).toBe(0);
    expect(r.record_date).toBe("2026-12-23");
    expect(r.current_stage).toBe("cockpit_ui_membership");
    expect(r.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["membership_six_stage_aligned", "total_record_aligned", "alignment_aligned_fresh", "stage_mapping_declared", "counts_consistent", "current_stage_consistent", "pending_reserved_matches_package", "price_null_not_deployed"]) expect(names).toContain(n);
  });
  it("stale record flips aligned=false, garbage today throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateProgressRecordAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.aligned).toBe(false);
    expect(stale.checks.find((c: any) => c.name === "alignment_aligned_fresh").pass).toBe(false);
    expect(() => evaluateProgressRecordAcceptance(b, { today: "tomorrow" })).toThrow();
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("progress_record_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["membership-switch"].progress_record_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.record_date).toBe("2026-12-23");
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressRecordAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderProgressRecordAcceptance(r)).toContain("进展记录验收");
    expect(() => client.validateProgressRecordAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateProgressRecordAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateProgressRecordAcceptance({ ...r, aligned: false })).toThrow();
    expect(() => client.validateProgressRecordAcceptance({ ...r, current_stage: "deployment" })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain("cockpit-membership-progress-record-acceptance");
    expect(html).toContain('src="js/membership-progress-record-acceptance.js" defer');
  });
});
