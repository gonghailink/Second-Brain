import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";
// Margin count alone hides resilience scale: margin 2 of 4 paid
// repos (50% can churn) vs 2 of 200 (1%) read identical. Signed
// share = margin / expanded; null mirrors margin (revenue
// unknown / no paid repos / zero revenue), no cost share = 1
// when paid repos exist, null when none (never fake 0/div0).
const MiB = 1024 * 1024;
const repos6 = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity expanded repo margin share (price=null)", () => {
  it("signed share exact, nulls honest", () => {
    const short: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(short.overage_expanded_repo_margin_share)
      .toBeCloseTo(short.overage_expanded_repo_margin / 6, 12);
    expect(short.overage_expanded_repo_margin_share).toBeLessThan(0);
    const covered: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    expect(covered.overage_expanded_repo_margin_share)
      .toBeCloseTo(covered.overage_expanded_repo_margin / 6, 12);
    expect(covered.overage_expanded_repo_margin_share).toBeGreaterThan(0);
    expect(covered.overage_expanded_repo_margin_share).toBeLessThanOrEqual(1);
    const unknown: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000 } as any);
    expect(unknown.overage_expanded_repo_margin_share).toBeNull();
    const zeroRev: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 0 } as any);
    expect(zeroRev.overage_expanded_repo_margin_share).toBeNull();
    const freeOnly: any = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(freeOnly.overage_expanded_repo_margin_share).toBeNull();
    const noCost: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 0, monthlyRevenueCents: 100 } as any);
    if (noCost.overage_total_estimated_cents_per_month === 0) {
      expect(noCost.overage_expanded_repo_margin_share).toBe(1);
    }
    expect(short.price).toBeNull();
  });
  it("frontend pins share exact, renders, tamper rejects", () => {
    const plan: any = meterCapacityPool({ repos: repos6(), opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("付费仓余量占付费仓" +
      (plan.overage_expanded_repo_margin_share * 100).toFixed(1) + "%");
    for (const bad of [
      { ...plan, overage_expanded_repo_margin_share: 0 },
      { ...plan, overage_expanded_repo_margin_share: null },
      { ...plan, overage_expanded_repo_margin_share: undefined },
    ]) expect(() => client.renderCapacityPool(bad)).toThrow();
  });
});
