import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Additional-needed clamps at 0 once covered: exactly break-even
// and 5 repos of churn headroom read identical. Signed margin =
// expanded - break-even count (negative = shortfall repos);
// revenue unknown / no paid repos / zero revenue honest null,
// no cost margin = all expanded repos (none needed).
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity expanded repo margin (price=null)", () => {
  it("signed margin exact, nulls honest", () => {
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(short.overage_expanded_repo_margin)
      .toBe(6 - short.overage_break_even_expanded_repo_count);
    expect(short.overage_expanded_repo_margin).toBeLessThan(0);
    expect(short.overage_expanded_repo_margin)
      .toBe(-short.overage_additional_expanded_repos_needed);
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_additional_expanded_repos_needed).toBe(0);
    expect(covered.overage_expanded_repo_margin)
      .toBe(6 - covered.overage_break_even_expanded_repo_count);
    expect(covered.overage_expanded_repo_margin).toBeGreaterThan(0);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_expanded_repo_margin).toBeNull();
    const zeroRev: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 0 } as any);
    expect(zeroRev.overage_expanded_repo_margin).toBeNull();
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_expanded_repo_margin).toBeNull();
    const noCost: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 0, monthlyRevenueCents: 100 } as any);
    if (noCost.overage_total_estimated_cents_per_month === 0) {
      expect(noCost.overage_expanded_repo_margin).toBe(6);
    }
    expect(short.price).toBeNull();
  });
  it("frontend pins margin exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("付费仓余量" + plan.overage_expanded_repo_margin + "个");
    for (const bad of [
      { ...plan, overage_expanded_repo_margin: 0 },
      { ...plan, overage_expanded_repo_margin: null },
      { ...plan, overage_expanded_repo_margin: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
