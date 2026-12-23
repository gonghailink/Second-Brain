import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Leg-alone对照 had covered+shortfall only: revenue far above
// a leg and revenue barely covering it read identical, unlike
// the total face (shortfall+surplus+net). Per-leg surplus:
// leg cost 0 with revenue = whole revenue surplus, leg cost 0
// revenue unknown = honest null (never fake 0), shortfall leg
// honest 0 surplus.
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity leg-alone surplus (price=null)", () => {
  it("per-leg surplus exact, nulls honest", () => {
    const p: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(p.overage_storage_leg_alone_surplus_cents_per_month)
      .toBeCloseTo(100 - p.overage_storage_cost_cents_per_month, 12);
    expect(p.overage_ops_leg_alone_surplus_cents_per_month).toBe(0);
    const rich: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(rich.overage_ops_leg_alone_surplus_cents_per_month)
      .toBeCloseTo(100000 - rich.overage_ops_cost_cents_per_month, 12);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_storage_leg_alone_surplus_cents_per_month).toBeNull();
    expect(unknown.overage_ops_leg_alone_surplus_cents_per_month).toBeNull();
    const noCost: any = meterCapacityPool({ repos: [{ tier: "free", usedBytes: MiB }], opsUsedToday: 0, monthlyRevenueCents: 50 } as any);
    expect(noCost.overage_storage_leg_alone_surplus_cents_per_month).toBe(50);
    expect(noCost.overage_ops_leg_alone_surplus_cents_per_month).toBe(50);
    const noCostUnknown: any = meterCapacityPool({ repos: [{ tier: "free", usedBytes: MiB }], opsUsedToday: 0 } as any);
    expect(noCostUnknown.overage_storage_leg_alone_surplus_cents_per_month).toBeNull();
    expect(client.renderCapacityPool(noCostUnknown)).toContain("单腿对照储存腿已覆盖");
    expect(p.price).toBeNull();
  });
  it("frontend pins per-leg surplus exact, renders, tamper rejects", () => {
    const p: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(p);
    expect(html).toContain("储存腿已覆盖（余" +
      p.overage_storage_leg_alone_surplus_cents_per_month.toFixed(1) + "美分）");
    for (const bad of [
      { ...p, overage_storage_leg_alone_surplus_cents_per_month: 0 },
      { ...p, overage_ops_leg_alone_surplus_cents_per_month: 5 },
      { ...p, overage_storage_leg_alone_surplus_cents_per_month: null },
      { ...p, overage_ops_leg_alone_surplus_cents_per_month: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
