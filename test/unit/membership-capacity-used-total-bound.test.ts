import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";

// Logical quotas got a safe-integer sum bound, physical used
// did not: repos (<=10000) x admin-configured cap (<=1e15B)
// sums past MAX_SAFE_INTEGER, losing integer precision in
// used/overage and every income field derived from them,
// while the frontend int0 pin accepted the unsafe total.
describe("capacity pool physical used total bound", () => {
  it("used sum past safe integer rejects fail-closed", () => {
    const repos = Array.from({ length: 10 }, () => ({
      tier: "expanded", usedBytes: 1_000_000_000_000_000,
    }));
    expect(meterCapacityPool({
      repos, opsUsedToday: 0,
      poolRepoCapBytes: 1_000_000_000_000_000,
      monthlyRevenueCents: 1000,
    })).toMatchObject({ ok: false, reason: "invalid_used_total", price: null });
  });

  it("in-bound configured cap and used still meter income", () => {
    const ok: any = meterCapacityPool({
      repos: [{ tier: "expanded", usedBytes: 200_000_000 }],
      opsUsedToday: 0, monthlyRevenueCents: 1000,
      poolRepoCapBytes: 1_000_000_000_000_000,
    });
    expect(ok.ok).toBe(true);
    expect(ok.used_bytes).toBe(200_000_000);
    expect(Number.isSafeInteger(ok.used_bytes)).toBe(true);
    expect(Number.isFinite(ok.overage_total_estimated_cents_per_month)).toBe(true);
  });

  it("frontend pins used total safe integer fail-closed", () => {
    const plan: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(client.renderCapacityPool(plan)).toContain("统一容量池");
    expect(() => client.renderCapacityPool({
      ...plan, used_bytes: Number.MAX_SAFE_INTEGER + 1,
      physical_used_bytes: Number.MAX_SAFE_INTEGER + 1,
    })).toThrow();
  });
});
