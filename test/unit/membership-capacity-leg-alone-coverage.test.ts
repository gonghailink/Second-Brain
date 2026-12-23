import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Total coverage/shortfall never said whether monthly revenue
// alone covers EACH cost leg: revenue may cover the storage
// leg yet not ops (or vice versa), so which leg drives the
// shortfall was invisible. Per-leg alone对照 (same revenue
// vs each leg separately, never double-counted as allocation):
// covered boolean + exact shortfall cents; leg cost 0 = covered
// honest 0 shortfall, revenue unknown with leg cost = null/null.
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity leg-alone income coverage (price=null)", () => {
  it("per-leg covered/shortfall exact, nulls honest", () => {
    const p: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    // storage leg ~4.6c covered by 100c; ops leg 450c not.
    expect(p.overage_storage_cost_cents_per_month).toBeLessThan(100);
    expect(p.overage_ops_cost_cents_per_month).toBeGreaterThan(100);
    expect(p.overage_storage_leg_alone_income_covered).toBe(true);
    expect(p.overage_storage_leg_alone_shortfall_cents_per_month).toBe(0);
    expect(p.overage_ops_leg_alone_income_covered).toBe(false);
    expect(p.overage_ops_leg_alone_shortfall_cents_per_month)
      .toBeCloseTo(p.overage_ops_cost_cents_per_month - 100, 12);
    const rich: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(rich.overage_storage_leg_alone_income_covered).toBe(true);
    expect(rich.overage_ops_leg_alone_income_covered).toBe(true);
    expect(rich.overage_ops_leg_alone_shortfall_cents_per_month).toBe(0);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_storage_leg_alone_income_covered).toBeNull();
    expect(unknown.overage_storage_leg_alone_shortfall_cents_per_month).toBeNull();
    expect(unknown.overage_ops_leg_alone_income_covered).toBeNull();
    expect(unknown.overage_ops_leg_alone_shortfall_cents_per_month).toBeNull();
    const noCost: any = meterCapacityPool({ repos: [{ tier: "free", usedBytes: MiB }], opsUsedToday: 0 } as any);
    expect(noCost.overage_storage_leg_alone_income_covered).toBe(true);
    expect(noCost.overage_ops_leg_alone_income_covered).toBe(true);
    expect(noCost.overage_storage_leg_alone_shortfall_cents_per_month).toBe(0);
    expect(noCost.overage_ops_leg_alone_shortfall_cents_per_month).toBe(0);
    expect(p.price).toBeNull();
  });
  it("frontend pins per-leg exact, renders, tamper rejects", () => {
    const p: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(p);
    expect(html).toContain("单腿对照储存腿已覆盖");
    expect(html).toContain("操作腿还缺" +
      p.overage_ops_leg_alone_shortfall_cents_per_month.toFixed(1) + "美分");
    for (const bad of [
      { ...p, overage_storage_leg_alone_income_covered: false },
      { ...p, overage_ops_leg_alone_income_covered: true },
      { ...p, overage_ops_leg_alone_shortfall_cents_per_month: 0 },
      { ...p, overage_storage_leg_alone_shortfall_cents_per_month: null },
      { ...p, overage_ops_leg_alone_shortfall_cents_per_month: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
