import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Whole-cent ceil per expanded repo over-collects vs the exact
// cost, but how much the pool actually collects in total and
// the rounding surplus were invisible (per-repo ceil alone
// reads like exact break-even). Collected = whole x expanded,
// surplus = collected - cost; no cost honest 0, cost with no
// paid repos honest null (never fake 0 collected).
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity whole-cent collected total (price=null)", () => {
  it("collected total and rounding surplus exact, nulls honest", () => {
    const r: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const cost = r.overage_total_estimated_cents_per_month;
    const whole = r.overage_break_even_whole_cents_per_expanded_repo_month;
    expect(r.overage_break_even_whole_cents_collected_cents_per_month).toBe(whole * 6);
    expect(Number.isInteger(r.overage_break_even_whole_cents_collected_cents_per_month)).toBe(true);
    expect(r.overage_break_even_whole_cents_rounding_surplus_cents_per_month)
      .toBeCloseTo(whole * 6 - cost, 9);
    expect(r.overage_break_even_whole_cents_rounding_surplus_cents_per_month)
      .toBeGreaterThanOrEqual(0);
    expect(r.overage_break_even_whole_cents_rounding_surplus_cents_per_month)
      .toBeLessThan(6);
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_break_even_whole_cents_collected_cents_per_month).toBeNull();
    expect(freeOnly.overage_break_even_whole_cents_rounding_surplus_cents_per_month).toBeNull();
    const idle: any = meterCapacityPool({ repos: [{ tier: "expanded", usedBytes: MiB }], opsUsedToday: 0 } as any);
    expect(idle.overage_break_even_whole_cents_collected_cents_per_month).toBe(0);
    expect(idle.overage_break_even_whole_cents_rounding_surplus_cents_per_month).toBe(0);
    expect(r.price).toBeNull();
  });
  it("frontend pins collected/surplus exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("整美分全池实收" +
      plan.overage_break_even_whole_cents_collected_cents_per_month + "美分/月");
    expect(html).toContain("取整余" +
      plan.overage_break_even_whole_cents_rounding_surplus_cents_per_month.toFixed(1) + "美分");
    for (const bad of [
      { ...plan, overage_break_even_whole_cents_collected_cents_per_month: 0 },
      { ...plan, overage_break_even_whole_cents_collected_cents_per_month: undefined },
      { ...plan, overage_break_even_whole_cents_rounding_surplus_cents_per_month: 0 },
      { ...plan, overage_break_even_whole_cents_rounding_surplus_cents_per_month: null },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
