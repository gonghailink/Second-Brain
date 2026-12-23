import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Per-repo break-even/shortfall are fractional cents, but a
// per-user price is collected in whole cents: charging the
// rounded-down fraction still leaves the pool short. Whole-cent
// ceil per expanded repo (like total break-even ceil), honest
// 0 no cost, null no paid repos / revenue unknown.
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity per-repo whole cents (price=null)", () => {
  it("ceil whole cents per expanded repo, nulls honest", () => {
    const r: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const cost = r.overage_total_estimated_cents_per_month;
    expect(r.overage_break_even_whole_cents_per_expanded_repo_month)
      .toBe(Math.ceil(cost / 6));
    expect(Number.isInteger(r.overage_break_even_whole_cents_per_expanded_repo_month)).toBe(true);
    expect(r.overage_break_even_whole_cents_per_expanded_repo_month * 6).toBeGreaterThanOrEqual(cost);
    expect(r.overage_income_shortfall_whole_cents_per_expanded_repo_month)
      .toBe(Math.ceil(r.overage_income_shortfall_cents_per_month / 6));
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_break_even_whole_cents_per_expanded_repo_month).toBeNull();
    expect(freeOnly.overage_income_shortfall_whole_cents_per_expanded_repo_month).toBeNull();
    const idle: any = meterCapacityPool({ repos: [{ tier: "expanded", usedBytes: MiB }], opsUsedToday: 0 } as any);
    expect(idle.overage_break_even_whole_cents_per_expanded_repo_month).toBe(0);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_income_shortfall_whole_cents_per_expanded_repo_month).toBeNull();
    expect(r.price).toBeNull();
  });
  it("frontend pins whole cents exact, renders integer, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("每付费仓需贡献整" +
      plan.overage_break_even_whole_cents_per_expanded_repo_month + "美分/月");
    expect(html).toContain("每付费仓还缺整" +
      plan.overage_income_shortfall_whole_cents_per_expanded_repo_month + "美分");
    for (const bad of [
      { ...plan, overage_break_even_whole_cents_per_expanded_repo_month: 0 },
      { ...plan, overage_break_even_whole_cents_per_expanded_repo_month: undefined },
      { ...plan, overage_income_shortfall_whole_cents_per_expanded_repo_month: 0 },
      { ...plan, overage_income_shortfall_whole_cents_per_expanded_repo_month: null },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
