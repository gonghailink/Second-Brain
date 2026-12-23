import { describe, expect, it } from "vitest";
import { meterCapacityPool, POOL_FREE_BYTES } from "../../src/lib/capacity-pool-core";

const MiB = 1024 * 1024;
describe("capacity pool unified metering", () => {
  it("pool is CF-account unified; paid users share it, quota is logical", () => {
    const r = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * MiB },
        { tier: "expanded", usedBytes: 32 * MiB },
      ],
      opsUsedToday: 10,
    }) as any;
    expect(r).toMatchObject({
      ok: true, pool_scope: "cf_account_unified",
      paid_users_separate_pool: false,
      per_user_quota: "logical_membership_tier",
      repo_count: 2, used_bytes: 36 * MiB,
      pool_free_bytes: POOL_FREE_BYTES,
      state: "ok", admission_new_free_repo: true, price: null,
    });
    expect(r.headroom_bytes).toBe(POOL_FREE_BYTES - 36 * MiB);
  });
  it("full pool blocks new free admission and flags paid coverage", () => {
    const repos = Array.from({ length: 30 }, () => ({ tier: "free", usedBytes: 4 * MiB }));
    const r = meterCapacityPool({ repos, opsUsedToday: 0 }) as any;
    expect(r.state).toBe("over_free_pool");
    expect(r.admission_new_free_repo).toBe(false);
    expect(r.overage_bytes).toBeGreaterThan(0);
    expect(r.paid_coverage_required).toBe(true);
  });
  it("repo/ops caps and garbage fail closed", () => {
    const many = Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 }));
    expect(meterCapacityPool({ repos: many, opsUsedToday: 1000 })).toMatchObject({
      ok: true, admission_new_free_repo: false,
    });
    expect(meterCapacityPool({ repos: [{ tier: "free", usedBytes: -1 }], opsUsedToday: 0 }))
      .toMatchObject({ ok: false });
    expect(meterCapacityPool({ repos: "x", opsUsedToday: 0 })).toMatchObject({ ok: false });
    expect(meterCapacityPool({ repos: [{ tier: "vip", usedBytes: 0 }], opsUsedToday: 0 }))
      .toMatchObject({ ok: false });
  });
});
