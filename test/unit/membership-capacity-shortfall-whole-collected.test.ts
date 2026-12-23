import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Break-even whole-cent collected/surplus exists, but the
// shortfall side only had per-repo whole cents: if every paid
// repo tops up that whole amount, total collected and rounding
// surplus vs exact shortfall were invisible. Collected =
// shortfall-whole x expanded, surplus = collected - shortfall;
// revenue unknown / no paid repos honest null, covered honest 0.
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity shortfall whole-cent collected total (price=null)", () => {
  it("collected total and rounding surplus exact, nulls honest", () => {
    const r: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const short = r.overage_income_shortfall_cents_per_month;
    const whole = r.overage_income_shortfall_whole_cents_per_expanded_repo_month;
    expect(short).toBeGreaterThan(0);
    expect(r.overage_income_shortfall_whole_cents_collected_cents_per_month).toBe(whole * 6);
    expect(Number.isInteger(r.overage_income_shortfall_whole_cents_collected_cents_per_month)).toBe(true);
    expect(r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month)
      .toBeCloseTo(whole * 6 - short, 9);
    expect(r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month)
      .toBeGreaterThanOrEqual(0);
    expect(r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month)
      .toBeLessThan(6);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_income_shortfall_whole_cents_collected_cents_per_month).toBeNull();
    expect(unknown.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month).toBeNull();
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_income_shortfall_whole_cents_collected_cents_per_month).toBeNull();
    expect(freeOnly.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month).toBeNull();
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_income_shortfall_whole_cents_collected_cents_per_month).toBe(0);
    expect(covered.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month).toBe(0);
    expect(r.price).toBeNull();
  });
  it("frontend pins collected/surplus exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("还缺整美分全池补齐" +
      plan.overage_income_shortfall_whole_cents_collected_cents_per_month + "美分/月");
    expect(html).toContain("补齐取整余" +
      plan.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month.toFixed(1) + "美分");
    for (const bad of [
      { ...plan, overage_income_shortfall_whole_cents_collected_cents_per_month: 0 },
      { ...plan, overage_income_shortfall_whole_cents_collected_cents_per_month: undefined },
      { ...plan, overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month: 0 },
      { ...plan, overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month: null },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
