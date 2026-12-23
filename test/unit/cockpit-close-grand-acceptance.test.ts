import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance, planCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit close grand acceptance 收尾大总核 (price=null)", () => {
  it("one grand verdict: close total + membership close + membership-cockpit check", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.grand_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.current_stage).toBe("cockpit_ui_membership"); expect(r.next_stage).toBe("deployment");
    expect(r.deploy_after_all_dev_done).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false); expect(r.sellable).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.summary.membership_ops_wired).toBe(r.summary.membership_ops_total);
    expect(r.summary.cockpit_ui_wired).toBe(r.summary.cockpit_ui_total);
    expect(r.summary.columns).toBe(20);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["close_total_pass", "membership_close_pass", "membership_cockpit_check_aligned", "pending_cross_face_consistent", "stage_before_deploy", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero", "all_development_acceptance_pass", "mothership_total_pass", "revenue_renewal_ledger_accepted", "revenue_same_ledger_monthly", "capacity_pool_unified_direct", "capacity_pool_admission_headroom_direct", "capacity_pool_admission_boundary_direct", "capacity_pool_admission_blockers_direct", "capacity_pool_admission_guidance_direct", "revenue_allocation_buckets_exact", "revenue_allocation_buckets_direct_only_exact", "capacity_pool_admission_queue_summary_direct", "revenue_owner_actual_share_grand_direct", "revenue_all_bucket_actual_shares_grand_direct"]) expect(names).toContain(n);
    expect(r.checks.length).toBe(21);
  });
  it("stale record fails grand, garbage throws, plan passes in grace", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.grand_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateCockpitCloseGrandAcceptance(b, [] as never)).toThrow();
    expect(planCockpitCloseGrandAcceptance(b, "2026-12-24").grand_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_close_grand_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_close_grand_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderCockpitCloseGrandAcceptance(r)).toContain("收尾大总核");
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, grand_pass: false })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, pending: [] })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, checks: r.checks.slice(0, 15) })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, checks: [...r.checks, { name: "filler", pass: true }] })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, checks: [...r.checks].reverse() })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, checks: r.checks.map((c: any, i: number) => i === 20 ? { name: "renamed", pass: true } : c) })).toThrow();
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("分配桶");
    expect(rendered).toContain("直营");
    expect(rendered).not.toContain("revenue_allocation_buckets_direct_only_exact");
    expect(rendered).not.toContain("revenue_allocation_buckets_exact");
    expect(rendered).not.toContain("capacity_pool_admission_guidance_direct");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-close-grand-acceptance"');
    expect(html).toContain('src="js/cockpit-close-grand-acceptance.js" defer');
  });
  it("tomorrow gain state summary exposed exact, frontend pinned", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.tomorrow_gain_summary).toEqual({
      exact_quota: { capacity_now: 1, capacity_after_ops_reset: 1, gain: 0, gain_share_of_tomorrow: 0, growth_vs_now: 0, growth_state: "computed" },
      ops_exhausted: { capacity_now: 0, capacity_after_ops_reset: 23, gain: 23, gain_share_of_tomorrow: 1, growth_vs_now: null, growth_state: "from_zero" },
      all_blocked: { capacity_now: 0, capacity_after_ops_reset: 0, gain: 0, gain_share_of_tomorrow: null, growth_vs_now: null, growth_state: "still_zero" },
      ops_990: { capacity_now: 10, capacity_after_ops_reset: 23, gain: 13, gain_share_of_tomorrow: 13 / 23, growth_vs_now: 1.3, growth_state: "computed" },
      ops_999: { capacity_now: 1, capacity_after_ops_reset: 23, gain: 22, gain_share_of_tomorrow: 22 / 23, growth_vs_now: 22, growth_state: "computed" },
    });
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("明日增量状态");
    expect(rendered).toContain("从0涨起");
    expect(rendered).toContain("明日仍为0");
    expect(rendered).toContain("操作999现在1明日23增22涨幅2200%");
    expect(rendered).not.toContain("from_zero");
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, tomorrow_gain_summary: undefined })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, tomorrow_gain_summary: { ...r.tomorrow_gain_summary, ops_990: { ...r.tomorrow_gain_summary.ops_990, growth_state: "from_zero" } } })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, tomorrow_gain_summary: { ...r.tomorrow_gain_summary, ghost: {} } })).toThrow();
  });
});
