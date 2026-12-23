import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";

// Income face exact shape: backend pins price=null /
// purchasable=false, but the frontend validator never pinned
// the response key set — ghost sellable/can_deploy/transactions
// keys (top level and nested) rode through and rendered as if
// the pool face claimed sale/deployment. Exact keys fail-closed.
describe("capacity pool exact response shape (price=null)", () => {
  const plan: any = meterCapacityPool({
    repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    ],
    opsUsedToday: 2000,
    monthlyRevenueCents: 100,
  });

  it("honest plan validates and renders", () => {
    expect(plan.ok).toBe(true);
    expect(client.validateCapacityPool(plan)).toBe(plan);
    expect(client.renderCapacityPool(plan)).toContain("收入覆盖");
  });

  it("ghost top-level sale/deploy keys rejected", () => {
    for (const ghost of [
      { sellable: true },
      { can_deploy: true },
      { transactions: 1 },
      { deployed: true },
    ]) {
      expect(() => client.validateCapacityPool({ ...plan, ...ghost }))
        .toThrow("bad_capacity_pool_response");
    }
  });

  it("ghost nested keys rejected", () => {
    const nested: any[] = [
      { ...plan, repos_by_tier: { ...plan.repos_by_tier, vip: 0 } },
      { ...plan, used_bytes_by_tier: { ...plan.used_bytes_by_tier, vip: 0 } },
      { ...plan, warn_buffer_share: { ...plan.warn_buffer_share, disk: 0 } },
      { ...plan, admission_queue_summary: {
          ...plan.admission_queue_summary, can_deploy: true } },
      { ...plan, admission_queue_summary: {
          ...plan.admission_queue_summary,
          remaining_after_ops_reset: {
            ...plan.admission_queue_summary.remaining_after_ops_reset,
            sellable: true } } },
    ];
    for (const bad of nested) {
      expect(() => client.validateCapacityPool(bad))
        .toThrow("bad_capacity_pool_response");
    }
  });

  it("missing top-level key rejected", () => {
    const { paid_capacity_burned, ...rest } = plan;
    expect(paid_capacity_burned).toBe(false);
    expect(() => client.validateCapacityPool(rest))
      .toThrow("bad_capacity_pool_response");
    const { overage_dominant_cost_leg, ...rest2 } = plan;
    expect(() => client.validateCapacityPool(rest2))
      .toThrow("bad_capacity_pool_response");
  });
});
