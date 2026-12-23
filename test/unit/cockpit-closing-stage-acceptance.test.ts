import { describe, expect, it } from "vitest";
import { evaluateCockpitClosingStageAcceptance, planCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-closing-stage-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit closing stage acceptance 收尾阶段验收 (price=null)", () => {
  it("one stage verdict: mothership close + cockpit-membership final + deploy total honest", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.stage_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.current_stage).toBe("cockpit_ui_membership"); expect(r.next_stage).toBe("deployment");
    expect(r.deploy_after_all_dev_done).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false); expect(r.sellable).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.checks.length).toBeGreaterThanOrEqual(7);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["mothership_close_pass", "cockpit_membership_final_aligned", "deploy_total_not_ready_honest", "stage_order_closing_before_deploy", "pending_reserved_exact", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"]) expect(names).toContain(n);
  });
  it("stale record fails stage, garbage throws, plan passes in grace", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.stage_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateCockpitClosingStageAcceptance(b, [] as never)).toThrow();
    expect(planCockpitClosingStageAcceptance(b, "2026-12-24").stage_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_closing_stage_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_closing_stage_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderCockpitClosingStageAcceptance(r)).toContain("收尾阶段验收");
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, stage_pass: false })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, current_stage: "deployment" })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, pending: [] })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, free_trial: true })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, settled_count: 9999 })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, record_date: "2099-01-01" })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, blockers: ["free"] })).toThrow();
    expect(() => client.validateCockpitClosingStageAcceptance({ ...r, checks: r.checks.map((c: any, i: number) => i === 0 ? { ...c, sellable: 1 } : c) })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-closing-stage-acceptance"');
    expect(html).toContain('src="js/cockpit-closing-stage-acceptance.js" defer');
  });
  it("backend input exact shape: ghost claim keys and fake dates throw fail-closed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    expect(() => evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23", deployed: true } as never)).toThrow();
    expect(() => evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23", can_deploy: true } as never)).toThrow();
    expect(() => evaluateCockpitClosingStageAcceptance(b, { sellable: 1 } as never)).toThrow();
    expect(() => evaluateCockpitClosingStageAcceptance(b, { today: "2026-02-30" })).toThrow();
    expect(() => evaluateCockpitClosingStageAcceptance(b, { today: "2026-13-01" })).toThrow();
    expect(() => evaluateCockpitClosingStageAcceptance(b, { today: 20261223 } as never)).toThrow();
    expect(() => planCockpitClosingStageAcceptance(b, "2026-02-30")).toThrow();
    expect(evaluateCockpitClosingStageAcceptance(b, {}).price).toBeNull();
  });
});
