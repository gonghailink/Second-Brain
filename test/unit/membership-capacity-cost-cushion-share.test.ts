import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Revenue cushion (net/revenue) never said how far COST can
// rise before coverage breaks, nor how far cost must fall
// when short. Signed cost cushion share = net / cost:
// positive = cost may rise that share and still cover,
// negative = cost must fall that share to cover (zero
// revenue = -1, cost must fall 100%). Revenue unknown or
// zero cost honest null (never fake 0/infinity).
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity cost cushion share (price=null)", () => {
  it("signed share exact, nulls honest", () => {
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(short.overage_cost_cushion_share)
      .toBeCloseTo(short.overage_income_net_cents_per_month /
        short.overage_total_estimated_cents_per_month, 12);
    expect(short.overage_cost_cushion_share).toBeLessThan(0);
    expect(short.overage_cost_cushion_share).toBeGreaterThanOrEqual(-1);
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_cost_cushion_share)
      .toBeCloseTo(covered.overage_income_net_cents_per_month /
        covered.overage_total_estimated_cents_per_month, 12);
    expect(covered.overage_cost_cushion_share).toBeGreaterThan(0);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_cost_cushion_share).toBeNull();
    const zeroRev: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 0 } as any);
    expect(zeroRev.overage_cost_cushion_share).toBeCloseTo(-1, 12);
    const noCost: any = meterCapacityPool({ repos: [{ tier: "free", usedBytes: MiB }], opsUsedToday: 0, monthlyRevenueCents: 100 } as any);
    expect(noCost.overage_total_estimated_cents_per_month).toBe(0);
    expect(noCost.overage_cost_cushion_share).toBeNull();
    expect(short.price).toBeNull();
  });
  it("frontend pins share exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(client.renderCapacityPool(plan)).toContain("成本可涨" +
      (plan.overage_cost_cushion_share * 100).toFixed(1) + "%仍覆盖");
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(client.renderCapacityPool(short)).toContain("成本需降" +
      (-short.overage_cost_cushion_share * 100).toFixed(1) + "%才覆盖");
    for (const bad of [
      { ...plan, overage_cost_cushion_share: 0 },
      { ...plan, overage_cost_cushion_share: null },
      { ...plan, overage_cost_cushion_share: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
