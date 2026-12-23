import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";

// Income inputs were bounded earlier, but logical quotas and
// pool settings were not: extreme values overflowed derived
// logical/ratio fields to Infinity and the frontend rejected
// the whole face. Generous shape bounds, values inside stay
// fully admin-configurable (数值不要写死), past bound rejects.
describe("capacity pool logical/setting input bounds", () => {
  it("logical quotas bounded per-entry and in sum, finite ratios", () => {
    for (const logicalQuotas of [
      [1e308, 1e308],
      [Number.MAX_SAFE_INTEGER + 1],
      [1_000_000_000_000_001],
      Array.from({ length: 100 }, () => 1_000_000_000_000_000),
    ]) {
      expect(meterCapacityPool({ repos: [], opsUsedToday: 0, logicalQuotas }))
        .toMatchObject({ ok: false, reason: "invalid_logical_quotas", price: null });
    }
    const ok: any = meterCapacityPool({
      repos: [{ tier: "expanded", usedBytes: 1024 }],
      opsUsedToday: 0,
      logicalQuotas: [10 * 1024 * 1024 * 1024, 1024 * 1024 * 1024],
    });
    expect(ok.ok).toBe(true);
    expect(Number.isFinite(ok.oversubscription_ratio)).toBe(true);
    expect(Number.isFinite(ok.logical_vs_pool_ratio)).toBe(true);
  });

  it("pool settings bounded safe integers, in-bound config still works", () => {
    for (const patch of [
      { poolFreeBytes: 1e308 },
      { poolFreeBytes: 1_000_000_000_000_001 },
      { poolMaxRepos: 1_000_000_001 },
      { poolFreeOpsPerDay: 1_000_000_000_001 },
      { poolRepoCapBytes: 1_000_000_000_000_001 },
      { freeQuotaBytes: 1_000_000_000_000_001 },
      { poolMaxRepos: Number.MAX_SAFE_INTEGER + 1 },
    ]) {
      const r: any = meterCapacityPool({ repos: [], opsUsedToday: 0, ...patch });
      expect(r.ok).toBe(false);
      expect(r.price).toBe(null);
    }
    const ok: any = meterCapacityPool({
      repos: [], opsUsedToday: 0,
      poolFreeBytes: 200_000_000, poolMaxRepos: 2000,
      poolFreeOpsPerDay: 5000, poolRepoCapBytes: 64 * 1024 * 1024,
      freeQuotaBytes: 8 * 1024 * 1024,
    });
    expect(ok.ok).toBe(true);
    expect(ok.pool_free_bytes).toBe(200_000_000);
  });

  it("frontend pins the same bounds fail-closed", () => {
    const plan: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(client.renderCapacityPool(plan)).toContain("统一容量池");
    for (const bad of [
      { ...plan, logical_committed_bytes: Number.MAX_SAFE_INTEGER + 1 },
      { ...plan, pool_free_bytes: 1_000_000_000_000_001 },
      { ...plan, pool_max_repos: 1_000_000_001 },
      { ...plan, ops_budget_per_day: 1_000_000_000_001 },
      { ...plan, free_quota_bytes: 1_000_000_000_000_001 },
      { ...plan, pool_repo_cap_bytes: 1_000_000_000_000_001 },
    ]) {
      expect(() => client.renderCapacityPool(bad)).toThrow();
    }
  });
});
