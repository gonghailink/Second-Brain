import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Coverage ratio / cost share never said how far revenue can
// fall before coverage breaks, nor how far it must grow when
// short. Signed cushion share = net / revenue: positive =
// revenue may drop that share, negative = revenue must grow
// that share. Revenue unknown / zero honest null (never fake
// 0/div0); no cost with revenue = 1 (all revenue is cushion).
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity revenue cushion share (price=null)", () => {
  it("signed share exact, nulls honest", () => {
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(short.overage_revenue_cushion_share)
      .toBeCloseTo(short.overage_income_net_cents_per_month / 100, 12);
    expect(short.overage_revenue_cushion_share).toBeLessThan(0);
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_revenue_cushion_share)
      .toBeCloseTo(covered.overage_income_net_cents_per_month / 100000, 12);
    expect(covered.overage_revenue_cushion_share).toBeGreaterThan(0);
    expect(covered.overage_revenue_cushion_share).toBeLessThanOrEqual(1);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_revenue_cushion_share).toBeNull();
    const zeroRev: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 0 } as any);
    expect(zeroRev.overage_revenue_cushion_share).toBeNull();
    const noCost: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 0, monthlyRevenueCents: 100 } as any);
    if (noCost.overage_total_estimated_cents_per_month === 0) {
      expect(noCost.overage_revenue_cushion_share).toBe(1);
    }
    expect(short.price).toBeNull();
  });
  it("frontend pins share exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("收入可跌" +
      (plan.overage_revenue_cushion_share * 100).toFixed(1) + "%仍覆盖");
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(client.renderCapacityPool(short)).toContain("收入需增" +
      (-short.overage_revenue_cushion_share * 100).toFixed(1) + "%才覆盖");
    for (const bad of [
      { ...plan, overage_revenue_cushion_share: 0 },
      { ...plan, overage_revenue_cushion_share: null },
      { ...plan, overage_revenue_cushion_share: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
