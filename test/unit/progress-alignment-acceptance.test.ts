import { describe, expect, it } from "vitest";
import { evaluateProgressAlignmentAcceptance, planProgressAlignmentAcceptance } from "../../src/lib/progress-alignment-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/progress-alignment-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("progress alignment acceptance 进展对齐验收 (price=null)", () => {
  it("one acceptance verdict over alignment + checklist + probe + final, honest pending", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressAlignmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.acceptance_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.current_stage).toBe("cockpit_ui_membership");
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.blockers).toContain("user_deploy_nod");
    expect(r.probe_executed).toBe(false); expect(r.probe_passed).toBe(false);
    expect(r.checks.length).toBeGreaterThanOrEqual(7);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["alignment_aligned_fresh", "checklist_honest_blockers", "probe_contract_not_executed", "final_pending_reserved", "stage_transition_criteria_listed", "no_skip_to_deployment_or_income", "price_null_not_deployed"]) expect(names).toContain(n);
    expect(r.transition_criteria.length).toBeGreaterThanOrEqual(4);
  });
  it("stale record fails acceptance, garbage input throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateProgressAlignmentAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.acceptance_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(stale.checks.find((c: any) => c.name === "alignment_aligned_fresh").pass).toBe(false);
    expect(() => evaluateProgressAlignmentAcceptance(b, { today: "tomorrow" })).toThrow();
    expect(() => evaluateProgressAlignmentAcceptance(b, [] as never)).toThrow();
    expect(planProgressAlignmentAcceptance(b, "2026-12-24").acceptance_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("progress_alignment_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].progress_alignment_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateProgressAlignmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderProgressAlignmentAcceptance(r)).toContain("进展对齐验收");
    expect(() => client.validateProgressAlignmentAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateProgressAlignmentAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateProgressAlignmentAcceptance({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateProgressAlignmentAcceptance({ ...r, acceptance_pass: false })).toThrow();
    expect(() => client.validateProgressAlignmentAcceptance({ ...r, pending: [] })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="progress-alignment-acceptance"');
    expect(html).toContain('src="js/progress-alignment-acceptance.js" defer');
  });
});
