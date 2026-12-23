import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Per-repo break-even cents existed, but how many paid repos at
// the current per-repo revenue are needed to cover overage cost
// (and how many more) was invisible. Needed = ceil(cost /
// revenue-per-expanded-repo); revenue unknown / no paid repos /
// zero per-repo revenue honest null, no cost honest 0.
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity break-even expanded repo count (price=null)", () => {
  it("needed and additional counts exact, nulls honest", () => {
    const r: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const perRepo = r.monthly_revenue_cents_per_expanded_repo;
    const cost = r.overage_total_estimated_cents_per_month;
    expect(cost).toBeGreaterThan(100);
    const want = Math.ceil(cost / perRepo);
    expect(r.overage_break_even_expanded_repo_count).toBe(want);
    expect(r.overage_additional_expanded_repos_needed).toBe(Math.max(want - 6, 0));
    expect(r.overage_additional_expanded_repos_needed).toBeGreaterThan(0);
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_break_even_expanded_repo_count)
      .toBe(Math.ceil(covered.overage_total_estimated_cents_per_month /
        covered.monthly_revenue_cents_per_expanded_repo));
    expect(covered.overage_additional_expanded_repos_needed).toBe(0);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_break_even_expanded_repo_count).toBeNull();
    expect(unknown.overage_additional_expanded_repos_needed).toBeNull();
    const zeroRev: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 0 } as any);
    expect(zeroRev.overage_break_even_expanded_repo_count).toBeNull();
    expect(zeroRev.overage_additional_expanded_repos_needed).toBeNull();
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_break_even_expanded_repo_count).toBeNull();
    expect(freeOnly.overage_additional_expanded_repos_needed).toBeNull();
    const noCost: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 0, monthlyRevenueCents: 100 } as any);
    if (noCost.overage_total_estimated_cents_per_month === 0) {
      expect(noCost.overage_break_even_expanded_repo_count).toBe(0);
      expect(noCost.overage_additional_expanded_repos_needed).toBe(0);
    }
    expect(r.price).toBeNull();
  });
  it("frontend pins counts exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("按现每付费仓收入需" + plan.overage_break_even_expanded_repo_count + "个付费仓覆盖");
    expect(html).toContain("还差" + plan.overage_additional_expanded_repos_needed + "个");
    for (const bad of [
      { ...plan, overage_break_even_expanded_repo_count: 6 },
      { ...plan, overage_break_even_expanded_repo_count: undefined },
      { ...plan, overage_additional_expanded_repos_needed: 0 },
      { ...plan, overage_additional_expanded_repos_needed: null },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
