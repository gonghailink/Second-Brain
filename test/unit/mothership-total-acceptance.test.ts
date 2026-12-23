import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance, planMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-total-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("mothership total acceptance 母舰验收总核 (price=null)", () => {
  it("true-runs closeout + all-dev + membership-cockpit + membership-close, deploy blocked", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.total_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.purchasable).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.faces).toEqual(["mothership_acceptance_closeout", "all_development_acceptance", "membership_cockpit_close_check", "membership_close", "revenue_renewal_ledger", "revenue_same_ledger"]);
    expect(r.checks).toHaveLength(17); expect(r.checks.find((c: any) => c.name === "owner_actual_share_total")?.pass).toBe(true); expect(r.owner_share_of_platform_net).toBeCloseTo(0.1,6); expect(r.owner_share_max).toBe(0.2); expect(r.shares_are_candidate_not_final).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_allocation_buckets_direct_only_exact")?.pass).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_allocation_buckets_exact")?.pass).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_monthly_rows_exact_phase")?.pass).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_monthly_rows_reverified")?.pass).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_renewal_ledger_monthly")?.pass).toBe(true); expect(r.checks.find((c: any) => c.name === "revenue_same_ledger_monthly")?.pass).toBe(true); expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.blockers.length).toBeGreaterThanOrEqual(1);
    expect(r.direct_only_summary).toEqual({ same_ledger_agent_share_units: 0, renewal_agent_share_units: 0, same_ledger_platform_share_of_agent_pct: null, renewal_platform_share_of_agent_pct: null, same_ledger_platform_equals_recognized: true, renewal_platform_equals_recognized: true, books_agree: true, summary_zh: "直营双账代理份额0 · 平台全额 · 分成率诚实空" });
  });
  it("stale fails, deploy claim and garbage throw", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    expect(evaluateMothershipTotalAcceptance(b, { today: "2026-12-26" }).total_pass).toBe(false);
    expect(() => evaluateMothershipTotalAcceptance(b, { can_deploy: true })).toThrow();
    expect(() => evaluateMothershipTotalAcceptance(b, [] as never)).toThrow();
    expect(planMothershipTotalAcceptance(b, "2026-12-24").total_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("mothership_total_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].mothership_total_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    const html2 = client.renderMothershipTotalAcceptance(r);
    expect(html2).toContain("母舰验收总核"); expect(html2).toContain("收入分配桶精确钉"); expect(html2).toContain("直营分配桶精确钉"); expect(html2).toContain("直营双账代理份额0 · 平台全额 · 分成率诚实空"); expect(html2).toContain("店主实际份额总核"); expect(html2).toContain("同账全桶实际份额"); expect(html2).toContain("运行40%"); expect(html2).not.toContain("owner_actual_share_total"); expect(html2).not.toContain("revenue_allocation_buckets_direct_only_exact"); expect(html2).not.toContain("revenue_allocation_buckets_exact");
    expect(client.zhError(new Error("bad_mothership_total_acceptance_response"))).not.toContain("bad_");
    expect(client.zhError(new Error("Failed to fetch"))).toContain("网络或服务异常");
    for (const bad of [{ price: 1 }, { deployed: true }, { can_deploy: true }, { total_pass: false }, { sellable: 1 }, { pending: [] }, { checks: r.checks.slice(0, 14) }, { checks: [...r.checks, { name: "filler", pass: true }] }, { checks: [...r.checks].reverse() }, { faces: [...r.faces].reverse() }, { settled_count: 0 }, { owner_share_of_platform_net: 0.19 }, { owner_share_of_platform_net: null }, { owner_share_max: 0.5 }, { shares_are_candidate_not_final: false }, { record_date: "垃圾" }, { direct_only_summary: null }, { direct_only_summary: { ...r.direct_only_summary, same_ledger_agent_share_units: 1 } }, { direct_only_summary: { ...r.direct_only_summary, same_ledger_platform_share_of_agent_pct: 100 } }])
      expect(() => client.validateMothershipTotalAcceptance({ ...r, ...bad })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="mothership-total-acceptance"');
    expect(html).toContain('src="js/mothership-total-acceptance.js" defer');
  });
});
