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

describe("capacity pool depth: per-tier usage + headrooms", () => {
  it("exposes used bytes by tier, ops/repo headroom, ops state, logical-vs-pool", () => {
    const r = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * MiB },
        { tier: "expanded", usedBytes: 32 * MiB },
        { tier: "admin", usedBytes: MiB },
      ],
      opsUsedToday: 900,
      logicalQuotas: [1024 * MiB],
    }) as any;
    expect(r.used_bytes_by_tier).toEqual({ free: 4 * MiB, expanded: 32 * MiB, admin: MiB });
    expect(r.ops_headroom_today).toBe(100);
    expect(r.ops_state).toBe("warn");
    expect(r.repo_headroom).toBe(997);
    expect(r.logical_vs_pool_ratio).toBeCloseTo((1024 * MiB) / POOL_FREE_BYTES, 9);
    const exhausted = meterCapacityPool({ repos: [], opsUsedToday: 1200 }) as any;
    expect(exhausted.ops_headroom_today).toBe(0);
    expect(exhausted.ops_state).toBe("exhausted");
    expect(exhausted.logical_vs_pool_ratio).toBeNull();
  });
});

describe("capacity pool tier share depth", () => {
  it("per-tier share of used/pool, avg per repo, dominant tier", () => {
    const r = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "free", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: 32 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(r.used_share_by_tier.free).toBeCloseTo(0.2, 9);
    expect(r.used_share_by_tier.expanded).toBeCloseTo(0.8, 9);
    expect(r.used_share_by_tier.admin).toBe(0);
    expect(r.pool_share_by_tier.expanded).toBeCloseTo(32 * MiB / POOL_FREE_BYTES, 9);
    expect(r.avg_used_bytes_by_tier).toEqual({ free: 4 * MiB, expanded: 32 * MiB, admin: null });
    expect(r.dominant_tier).toBe("expanded");
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.used_share_by_tier).toEqual({ free: 0, expanded: 0, admin: 0 });
    expect(empty.dominant_tier).toBeNull();
    expect(empty.avg_used_bytes_by_tier).toEqual({ free: null, expanded: null, admin: null });
  });
});

describe("capacity pool dominant tie truth (price=null, not deployed)", () => {
  it("backend names every tied tier, not only fixed-order winner", () => {
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: 4 * MiB },
      { tier: "admin", usedBytes: MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.dominant_tier).toBe("free");
    expect(tie.dominant_tiers).toEqual(["free", "expanded"]);
    expect(tie.dominant_tie).toBe(true);
    const tie3 = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 2 * MiB },
      { tier: "expanded", usedBytes: 2 * MiB },
      { tier: "admin", usedBytes: 2 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie3.dominant_tiers).toEqual(["free", "expanded", "admin"]);
    expect(tie3.dominant_tie).toBe(true);
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB },
      { tier: "expanded", usedBytes: 8 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.dominant_tiers).toEqual(["expanded"]);
    expect(solo.dominant_tie).toBe(false);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.dominant_tiers).toEqual([]);
    expect(empty.dominant_tie).toBe(false);
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant margin backend truth (price=null, not deployed)", () => {
  it("dominant_tier is tiers[0]; used/margin bytes named, tie margin 0, empty null", () => {
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "admin", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.dominant_tiers).toEqual(["free", "admin"]);
    expect(tie.dominant_tier).toBe("free");
    expect(tie.dominant_used_bytes).toBe(4 * MiB);
    expect(tie.dominant_margin_bytes).toBe(0);
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.dominant_tier).toBe("expanded");
    expect(solo.dominant_used_bytes).toBe(8 * MiB);
    expect(solo.dominant_margin_bytes).toBe(5 * MiB);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.dominant_used_bytes).toBeNull();
    expect(empty.dominant_margin_bytes).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant margin runner-up named (price=null, not deployed)", () => {
  it("runner-up tiers/bytes + margin share; tie no distinct runner-up; empty null", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.runner_up_tiers).toEqual(["admin"]);
    expect(solo.runner_up_used_bytes).toBe(3 * MiB);
    expect(solo.dominant_margin_share_of_used).toBeCloseTo(5 / 12, 12);
    const only = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(only.runner_up_tiers).toEqual(["expanded", "admin"]);
    expect(only.runner_up_used_bytes).toBe(0);
    expect(only.dominant_margin_share_of_used).toBe(1);
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "admin", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.runner_up_tiers).toEqual([]);
    expect(tie.runner_up_used_bytes).toBe(4 * MiB);
    expect(tie.dominant_margin_share_of_used).toBe(0);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.runner_up_tiers).toEqual([]);
    expect(empty.runner_up_used_bytes).toBeNull();
    expect(empty.dominant_margin_share_of_used).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant vs rest combined (price=null, not deployed)", () => {
  it("lead over runner-up is not majority: rest/margin-vs-rest/exceeds; empty null", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.non_dominant_used_bytes).toBe(4 * MiB);
    expect(solo.dominant_margin_vs_rest_bytes).toBe(4 * MiB);
    expect(solo.dominant_exceeds_rest).toBe(true);
    const plurality = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "expanded", usedBytes: 3 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(plurality.dominant_margin_bytes).toBe(MiB);
    expect(plurality.non_dominant_used_bytes).toBe(6 * MiB);
    expect(plurality.dominant_margin_vs_rest_bytes).toBe(-2 * MiB);
    expect(plurality.dominant_exceeds_rest).toBe(false);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.non_dominant_used_bytes).toBeNull();
    expect(empty.dominant_margin_vs_rest_bytes).toBeNull();
    expect(empty.dominant_exceeds_rest).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity rest tiers named + shares (price=null, not deployed)", () => {
  it("rest combined names who, share of used, signed margin share; tie/empty honest", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.non_dominant_tiers).toEqual(["free", "admin"]);
    expect(solo.non_dominant_share_of_used).toBeCloseTo(4 / 12, 12);
    expect(solo.dominant_margin_vs_rest_share_of_used).toBeCloseTo(4 / 12, 12);
    const plurality = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "expanded", usedBytes: 3 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(plurality.non_dominant_tiers).toEqual(["expanded", "admin"]);
    expect(plurality.non_dominant_share_of_used).toBeCloseTo(0.6, 12);
    expect(plurality.dominant_margin_vs_rest_share_of_used).toBeCloseTo(-0.2, 12);
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "admin", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: MiB },
    ], opsUsedToday: 0 }) as any;
    // dominant_tier=free (tier order); rest names the tied peer too.
    expect(tie.non_dominant_tiers).toEqual(["expanded", "admin"]);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.non_dominant_tiers).toEqual([]);
    expect(empty.non_dominant_share_of_used).toBeNull();
    expect(empty.dominant_margin_vs_rest_share_of_used).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity rest per-tier breakdown (price=null, not deployed)", () => {
  it("each rest tier named with own bytes/share; tie peer included; empty []", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.non_dominant_breakdown).toEqual([
      { tier: "free", used_bytes: MiB, share_of_used: 1 / 12, share_of_rest: 0.25, share_of_pool: MiB / 100_000_000 },
      { tier: "admin", used_bytes: 3 * MiB, share_of_used: 0.25, share_of_rest: 0.75, share_of_pool: 3 * MiB / 100_000_000 },
    ]);
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * MiB }, { tier: "admin", usedBytes: 4 * MiB },
      { tier: "expanded", usedBytes: MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.non_dominant_breakdown.map((b: any) => b.tier)).toEqual(["expanded", "admin"]);
    expect(tie.non_dominant_breakdown[1].share_of_used).toBeCloseTo(4 / 9, 12);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.non_dominant_breakdown).toEqual([]);
    expect(empty.price).toBeNull();
  });
});

describe("capacity rest per-tier share of rest (price=null, not deployed)", () => {
  it("each rest tier share within rest; rest=0 null never fake", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.non_dominant_breakdown.map((b: any) => b.share_of_rest)).toEqual([0.25, 0.75]);
    const only = meterCapacityPool({ repos: [
      { tier: "expanded", usedBytes: 8 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(only.non_dominant_breakdown.map((b: any) => b.share_of_rest)).toEqual([null, null]);
    expect(only.price).toBeNull();
  });
});

describe("capacity rest share of free pool (price=null, not deployed)", () => {
  it("rest combined + per-tier share of 100MB pool; empty null", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.non_dominant_share_of_pool).toBeCloseTo(4 * MiB / 100_000_000, 12);
    expect(solo.non_dominant_breakdown.map((b: any) => b.share_of_pool))
      .toEqual([MiB / 100_000_000, 3 * MiB / 100_000_000]);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.non_dominant_share_of_pool).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant share of free pool (price=null, not deployed)", () => {
  it("dominant tier pool share exposed; empty null never fake", () => {
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.dominant_share_of_pool).toBeCloseTo(8 * MiB / 100_000_000, 12);
    expect(solo.dominant_share_of_pool + solo.non_dominant_share_of_pool)
      .toBeCloseTo(solo.utilization_ratio, 12);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.dominant_share_of_pool).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant tiers combined share of pool (price=null, not deployed)", () => {
  it("tied dominant tiers combined bytes/share; solo equals dominant; empty null", () => {
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 4 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.dominant_tiers_combined_used_bytes).toBe(16 * MiB);
    expect(tie.dominant_tiers_combined_share_of_pool).toBeCloseTo(16 * MiB / 100_000_000, 12);
    expect(tie.dominant_tiers_combined_share_of_used).toBeCloseTo(0.8, 12);
    const solo = meterCapacityPool({ repos: [
      { tier: "expanded", usedBytes: 8 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.dominant_tiers_combined_share_of_pool).toBe(solo.dominant_share_of_pool);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.dominant_tiers_combined_used_bytes).toBeNull();
    expect(empty.dominant_tiers_combined_share_of_pool).toBeNull();
    expect(empty.dominant_tiers_combined_share_of_used).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity dominant combined vs outside tiers (price=null, not deployed)", () => {
  it("tied combined vs outside-only rest; solo equals rest; empty null", () => {
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 4 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.outside_dominant_tiers).toEqual(["admin"]);
    expect(tie.outside_dominant_used_bytes).toBe(4 * MiB);
    expect(tie.outside_dominant_share_of_used).toBeCloseTo(0.2, 12);
    expect(tie.outside_dominant_share_of_pool).toBeCloseTo(4 * MiB / 100_000_000, 12);
    expect(tie.dominant_tiers_combined_margin_vs_outside_bytes).toBe(12 * MiB);
    expect(tie.dominant_tiers_combined_margin_vs_outside_share_of_used).toBeCloseTo(0.6, 12);
    expect(tie.dominant_tiers_combined_margin_vs_outside_share_of_pool).toBeCloseTo(12 * MiB / 100_000_000, 12);
    expect(tie.dominant_tiers_combined_margin_vs_outside_share_of_outside).toBeCloseTo(3, 12);
    expect(tie.dominant_tiers_combined_margin_vs_outside_share_of_combined).toBeCloseTo(0.75, 12);
    expect(tie.dominant_tiers_combined_exceeds_outside).toBe(true);
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.outside_dominant_tiers).toEqual(["free", "admin"]);
    expect(solo.outside_dominant_used_bytes).toBe(solo.non_dominant_used_bytes);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.outside_dominant_tiers).toEqual([]);
    expect(empty.outside_dominant_used_bytes).toBeNull();
    expect(empty.dominant_tiers_combined_exceeds_outside).toBeNull();
    expect(empty.dominant_tiers_combined_margin_vs_outside_share_of_pool).toBeNull();
    expect(empty.dominant_tiers_combined_margin_vs_outside_share_of_outside).toBeNull();
    expect(empty.dominant_tiers_combined_margin_vs_outside_share_of_combined).toBeNull();
    expect(empty.price).toBeNull();
  });
});

describe("capacity outside dominant breakdown (price=null, not deployed)", () => {
  it("per outside tier share of outside; solo equals rest breakdown; empty []", () => {
    const tie = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 4 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(tie.outside_dominant_breakdown).toEqual([{
      tier: "admin", used_bytes: 4 * MiB, share_of_used: 0.2,
      share_of_outside: 1, share_of_pool: 4 * MiB / 100_000_000,
    }]);
    const solo = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 3 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(solo.outside_dominant_breakdown.map((b: any) => [b.tier, b.share_of_outside]))
      .toEqual([["free", 0.25], ["admin", 0.75]]);
    const all = meterCapacityPool({ repos: [
      { tier: "expanded", usedBytes: 8 * MiB },
    ], opsUsedToday: 0 }) as any;
    expect(all.outside_dominant_breakdown.map((b: any) => b.share_of_outside))
      .toEqual([null, null]);
    const empty = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(empty.outside_dominant_breakdown).toEqual([]);
    expect(empty.price).toBeNull();
  });
});

describe("capacity pool bytes configurable, margin share follows setting (price=null)", () => {
  it("poolFreeBytes setting drives margin share_of_pool; default unchanged; bad setting rejected", () => {
    const repos = [
      { tier: "free", usedBytes: 8 * MiB }, { tier: "expanded", usedBytes: 8 * MiB },
      { tier: "admin", usedBytes: 4 * MiB },
    ];
    const custom = meterCapacityPool({ repos, opsUsedToday: 0, poolFreeBytes: 200_000_000 }) as any;
    expect(custom.ok).toBe(true);
    expect(custom.pool_free_bytes).toBe(200_000_000);
    expect(custom.pool_free_bytes_configured).toBe(true);
    // 12MiB combined-vs-outside margin over the configured pool, not hardcoded 100MB
    expect(custom.dominant_tiers_combined_margin_vs_outside_share_of_pool)
      .toBeCloseTo(12 * MiB / 200_000_000, 12);
    expect(custom.utilization_ratio).toBeCloseTo(20 * MiB / 200_000_000, 12);
    expect(custom.headroom_bytes).toBe(200_000_000 - 20 * MiB);
    const dflt = meterCapacityPool({ repos, opsUsedToday: 0 }) as any;
    expect(dflt.pool_free_bytes).toBe(100_000_000);
    expect(dflt.pool_free_bytes_configured).toBe(false);
    expect(dflt.dominant_tiers_combined_margin_vs_outside_share_of_pool)
      .toBeCloseTo(12 * MiB / 100_000_000, 12);
    for (const bad of [0, -1, 1.5, "200MB", NaN]) { // null=absence, see null-absence test
      const r = meterCapacityPool({ repos, opsUsedToday: 0, poolFreeBytes: bad }) as any;
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_pool_free_bytes");
      expect(r.price).toBeNull();
    }
  });
});

describe("capacity pool numerics configurable, none hardcoded (price=null)", () => {
  it("maxRepos/opsPerDay/repoCap/freeQuota settings drive admission; defaults unchanged; bad rejected", () => {
    const repos = [{ tier: "free", usedBytes: 8 * MiB }];
    // Custom: 1 repo slot (full), ops budget 5 (used 5 exhausted),
    // repo cap 16MiB (8MiB row legal), free quota 200MiB > headroom.
    const custom = meterCapacityPool({
      repos, opsUsedToday: 5, poolMaxRepos: 1, poolFreeOpsPerDay: 5,
      poolRepoCapBytes: 16 * MiB, freeQuotaBytes: 200 * MiB,
    }) as any;
    expect(custom.ok).toBe(true);
    expect(custom.pool_max_repos).toBe(1);
    expect(custom.pool_max_repos_configured).toBe(true);
    expect(custom.ops_budget_per_day).toBe(5);
    expect(custom.pool_free_ops_per_day_configured).toBe(true);
    expect(custom.pool_repo_cap_bytes).toBe(16 * MiB);
    expect(custom.pool_repo_cap_bytes_configured).toBe(true);
    expect(custom.free_quota_bytes).toBe(200 * MiB);
    expect(custom.free_quota_bytes_configured).toBe(true);
    expect(custom.admission_blockers).toEqual(
      ["repo_count_full", "headroom_below_free_quota", "ops_exhausted"]);
    expect(custom.repo_headroom).toBe(0);
    expect(custom.ops_headroom_today).toBe(0);
    expect(custom.ops_state).toBe("exhausted");
    // Row over configured cap rejected; same row legal by default.
    expect(meterCapacityPool({ repos: [{ tier: "free", usedBytes: 20 * MiB }],
      opsUsedToday: 0, poolRepoCapBytes: 16 * MiB })).toMatchObject({ ok: false, reason: "invalid_repo_row" });
    const dflt = meterCapacityPool({ repos, opsUsedToday: 5 }) as any;
    expect(dflt.pool_max_repos).toBe(1000);
    expect(dflt.pool_max_repos_configured).toBe(false);
    expect(dflt.ops_budget_per_day).toBe(1000);
    expect(dflt.pool_free_ops_per_day_configured).toBe(false);
    expect(dflt.pool_repo_cap_bytes).toBe(32 * MiB);
    expect(dflt.pool_repo_cap_bytes_configured).toBe(false);
    expect(dflt.free_quota_bytes).toBe(4 * MiB);
    expect(dflt.free_quota_bytes_configured).toBe(false);
    expect(dflt.admission_new_free_repo).toBe(true);
    for (const [field, reason] of [
      ["poolMaxRepos", "invalid_pool_max_repos"],
      ["poolFreeOpsPerDay", "invalid_pool_free_ops_per_day"],
      ["poolRepoCapBytes", "invalid_pool_repo_cap_bytes"],
      ["freeQuotaBytes", "invalid_free_quota_bytes"],
    ] as const) {
      for (const bad of [0, -1, 1.5, "5", NaN]) {
        const r = meterCapacityPool({ repos, opsUsedToday: 0, [field]: bad }) as any;
        expect(r.ok).toBe(false);
        expect(r.reason).toBe(reason);
        expect(r.price).toBeNull();
      }
    }
  });
});

describe("capacity pool warn ratio configurable, not hardcoded 80% (price=null)", () => {
  it("poolWarnRatio drives pool+ops warn state; default 0.8; bad rejected", () => {
    const repos = [
      { tier: "free", usedBytes: 30 * MiB },
      { tier: "expanded", usedBytes: 30 * MiB },
    ];
    const custom = meterCapacityPool({ repos, opsUsedToday: 600, poolWarnRatio: 0.5 }) as any;
    expect(custom.ok).toBe(true);
    expect(custom.pool_warn_ratio).toBe(0.5);
    expect(custom.pool_warn_ratio_configured).toBe(true);
    expect(custom.state).toBe("warn");
    expect(custom.ops_state).toBe("warn");
    const dflt = meterCapacityPool({ repos, opsUsedToday: 600 }) as any;
    expect(dflt.pool_warn_ratio).toBe(0.8);
    expect(dflt.pool_warn_ratio_configured).toBe(false);
    expect(dflt.state).toBe("ok");
    expect(dflt.ops_state).toBe("ok");
    for (const bad of [0, -0.1, 1.01, NaN, "0.5"]) {
      const r = meterCapacityPool({ repos, opsUsedToday: 0, poolWarnRatio: bad }) as any;
      expect(r).toMatchObject({ ok: false, reason: "invalid_pool_warn_ratio", price: null });
    }
  });
});

describe("capacity pool warn headroom three legs (price=null)", () => {
  it("repos_state + distance-to-warn for pool/ops/repos follow configured ratio", () => {
    const repos = Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 }));
    const r = meterCapacityPool({ repos, opsUsedToday: 400, poolWarnRatio: 0.5 }) as any;
    expect(r.ok).toBe(true);
    expect(r.repos_state).toBe("warn");
    expect(r.warn_headroom_bytes).toBe(50_000_000);
    expect(r.ops_warn_headroom_today).toBe(100);
    expect(r.repo_warn_headroom).toBe(0);
    const ok = meterCapacityPool({ repos: repos.slice(0, 100), opsUsedToday: 100 }) as any;
    expect(ok.repos_state).toBe("ok");
    expect(ok.warn_headroom_bytes).toBe(80_000_000);
    expect(ok.ops_warn_headroom_today).toBe(700);
    expect(ok.repo_warn_headroom).toBe(700);
    const full = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    }) as any;
    expect(full.repos_state).toBe("full");
    expect(full.repo_warn_headroom).toBe(0);
    expect(full.ops_warn_headroom_today).toBe(0);
  });
});
describe("capacity pool warn excess past line (price=null)", () => {
  it("headroom 0 conflated at-line vs far past: excess + past legs named", () => {
    const repos = Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 }));
    const r = meterCapacityPool({ repos, opsUsedToday: 400, poolWarnRatio: 0.5 }) as any;
    expect(r.warn_excess_bytes).toBe(0);
    expect(r.ops_warn_excess_today).toBe(0);
    expect(r.repo_warn_excess).toBe(100);
    expect(r.warn_legs_past).toEqual(["repos"]);
    expect(r.warn_legs_past_count).toBe(1);
    const full = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(full.warn_excess_bytes).toBe(20_000_000);
    expect(full.ops_warn_excess_today).toBe(200);
    expect(full.repo_warn_excess).toBe(200);
    expect(full.warn_legs_past).toEqual(["pool", "ops", "repos"]);
    expect(full.warn_legs_past_count).toBe(3);
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_legs_past).toEqual([]);
    expect(ok.warn_legs_past_count).toBe(0);
  });
});
describe("capacity pool warn excess severity share (price=null)", () => {
  it("absolute excess incomparable across legs: share of budget + worst leg", () => {
    const r = meterCapacityPool({
      repos: Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 400, poolWarnRatio: 0.5,
    }) as any;
    expect(r.warn_excess_share).toEqual({ pool: 0, ops: 0, repos: 0.1 });
    expect(r.warn_worst_leg).toBe("repos");
    expect(r.warn_worst_excess_share).toBe(0.1);
    const full = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(full.warn_excess_share).toEqual({ pool: 0.2, ops: 0.2, repos: 0.2 });
    expect(full.warn_worst_leg).toBe("pool");
    expect(full.warn_worst_excess_share).toBe(0.2);
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_excess_share).toEqual({ pool: 0, ops: 0, repos: 0 });
    expect(ok.warn_worst_leg).toBeNull();
    expect(ok.warn_worst_excess_share).toBe(0);
  });
});
describe("capacity pool warn remaining legs + closest (price=null)", () => {
  it("past share, remaining legs, headroom share, closest leg named", () => {
    const r = meterCapacityPool({
      repos: Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 400, poolWarnRatio: 0.5,
    }) as any;
    expect(r.warn_legs_past_share).toBeCloseTo(1 / 3, 12);
    expect(r.warn_legs_remaining).toEqual(["pool", "ops"]);
    expect(r.warn_legs_remaining_count).toBe(2);
    expect(r.warn_headroom_share).toEqual({ pool: 0.5, ops: 0.1, repos: 0 });
    expect(r.warn_closest_leg).toBe("ops");
    expect(r.warn_closest_headroom_share).toBe(0.1);
    const full = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(full.warn_legs_past_share).toBe(1);
    expect(full.warn_legs_remaining).toEqual([]);
    expect(full.warn_legs_remaining_count).toBe(0);
    expect(full.warn_closest_leg).toBeNull();
    expect(full.warn_closest_headroom_share).toBeNull();
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_legs_past_share).toBe(0);
    expect(ok.warn_legs_remaining).toEqual(["pool", "ops", "repos"]);
    expect(ok.warn_headroom_share).toEqual({ pool: 0.8, ops: 0.8, repos: 0.8 });
    expect(ok.warn_closest_leg).toBe("pool");
    expect(ok.warn_closest_headroom_share).toBe(0.8);
  });
});
describe("capacity pool warn thresholds exposed (price=null)", () => {
  it("ratio alone hid actual line values per leg; thresholds derive from configured budgets", () => {
    const r = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(r.warn_threshold_bytes).toBe(80000000);
    expect(r.ops_warn_threshold_today).toBe(800);
    expect(r.repo_warn_threshold).toBe(800);
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.5,
      poolFreeBytes: 1000001, poolFreeOpsPerDay: 999, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_threshold_bytes).toBe(500001);
    expect(c.ops_warn_threshold_today).toBe(500);
    expect(c.repo_warn_threshold).toBe(167);
    expect(c.warn_headroom_bytes).toBe(c.warn_threshold_bytes);
  });
});
describe("capacity pool warn buffer exposed (price=null)", () => {
  it("threshold alone hid buffer to full and ceil making warn line equal full", () => {
    const r = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(r.warn_buffer_bytes).toBe(20000000);
    expect(r.ops_warn_buffer_today).toBe(200);
    expect(r.repo_warn_buffer).toBe(200);
    expect(r.warn_buffer_share).toEqual({ pool: 0.2, ops: 0.2, repos: 0.2 });
    expect(r.warn_threshold_share).toEqual({ pool: 0.8, ops: 0.8, repos: 0.8 });
    expect(r.warn_no_early_legs).toEqual([]);
    expect(r.warn_no_early_count).toBe(0);
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_threshold_bytes).toBe(3);
    expect(c.warn_buffer_bytes).toBe(0);
    expect(c.warn_threshold_share.pool).toBe(1);
    expect(c.warn_no_early_legs).toEqual(["pool", "ops"]);
    expect(c.warn_no_early_count).toBe(2);
  });
});
describe("capacity pool warn buffer remaining (price=null)", () => {
  it("buffer size alone hid how much buffer past-warn usage already ate", () => {
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_buffer_remaining_bytes).toBe(20000000);
    expect(ok.ops_warn_buffer_remaining_today).toBe(200);
    expect(ok.repo_warn_buffer_remaining).toBe(200);
    expect(ok.warn_buffer_consumed_share).toEqual({ pool: 0, ops: 0, repos: 0 });
    expect(ok.warn_buffer_exhausted_legs).toEqual([]);
    expect(ok.warn_buffer_exhausted_count).toBe(0);
    // pool 90MB used: excess 10MB eats half the 20MB buffer;
    // ops 1000: excess 200 eats whole buffer; repos 900: half.
    const r = meterCapacityPool({
      repos: Array.from({ length: 900 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(r.warn_buffer_remaining_bytes).toBe(10000000);
    expect(r.ops_warn_buffer_remaining_today).toBe(0);
    expect(r.repo_warn_buffer_remaining).toBe(100);
    expect(r.warn_buffer_consumed_share).toEqual({ pool: 0.5, ops: 1, repos: 0.5 });
    expect(r.warn_buffer_exhausted_legs).toEqual(["ops"]);
    expect(r.warn_buffer_exhausted_count).toBe(1);
    // No-early leg (buffer 0): consumed share honest null, never fake 0/0.
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_buffer_consumed_share.pool).toBeNull();
    expect(c.warn_buffer_consumed_share.ops).toBeNull();
    expect(c.warn_buffer_consumed_share.repos).toBe(0);
    expect(c.warn_buffer_remaining_bytes).toBe(0);
  });
});
describe("capacity pool warn buffer remaining share (price=null)", () => {
  it("consumed share alone hid remaining share and most-consumed leg", () => {
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_buffer_remaining_share).toEqual({ pool: 1, ops: 1, repos: 1 });
    expect(ok.warn_buffer_most_consumed_leg).toBeNull();
    expect(ok.warn_buffer_most_consumed_share).toBe(0);
    const r = meterCapacityPool({
      repos: Array.from({ length: 900 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(r.warn_buffer_remaining_share).toEqual({ pool: 0.5, ops: 0, repos: 0.5 });
    expect(r.warn_buffer_most_consumed_leg).toBe("ops");
    expect(r.warn_buffer_most_consumed_share).toBe(1);
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_buffer_remaining_share.pool).toBeNull();
    expect(c.warn_buffer_remaining_share.ops).toBeNull();
    expect(c.warn_buffer_remaining_share.repos).toBe(1);
    expect(c.warn_buffer_most_consumed_leg).toBeNull();
  });
});
describe("capacity pool warn buffer zone legs (price=null)", () => {
  it("exhausted named but partial/untouched buffer legs invisible", () => {
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_buffer_untouched_legs).toEqual(["pool", "ops", "repos"]);
    expect(ok.warn_buffer_untouched_count).toBe(3);
    expect(ok.warn_buffer_partial_legs).toEqual([]);
    expect(ok.warn_buffer_partial_count).toBe(0);
    const r = meterCapacityPool({
      repos: Array.from({ length: 900 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(r.warn_buffer_partial_legs).toEqual(["pool", "repos"]);
    expect(r.warn_buffer_partial_count).toBe(2);
    expect(r.warn_buffer_untouched_legs).toEqual([]);
    expect(r.warn_buffer_untouched_count).toBe(0);
    // No-early legs (buffer 0) are neither untouched nor partial.
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_buffer_untouched_legs).toEqual(["repos"]);
    expect(c.warn_buffer_partial_legs).toEqual([]);
  });
});
describe("capacity pool warn buffer least consumed (price=null)", () => {
  it("most-consumed named but least-consumed buffer leg invisible", () => {
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.warn_buffer_least_consumed_leg).toBe("pool");
    expect(ok.warn_buffer_least_consumed_share).toBe(0);
    const r = meterCapacityPool({
      repos: Array.from({ length: 900 }, () => ({ tier: "free", usedBytes: 100000 })),
      opsUsedToday: 1000,
    }) as any;
    expect(r.warn_buffer_least_consumed_leg).toBe("pool");
    expect(r.warn_buffer_least_consumed_share).toBe(0.5);
    // No-early legs excluded; only repos has buffer.
    const c = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 333,
    }) as any;
    expect(c.warn_buffer_least_consumed_leg).toBe("repos");
    expect(c.warn_buffer_least_consumed_share).toBe(0);
    // All legs no-early: honest null/null, never fake leg.
    const n = meterCapacityPool({
      repos: [], opsUsedToday: 0, poolWarnRatio: 0.8,
      poolFreeBytes: 3, poolFreeOpsPerDay: 3, poolMaxRepos: 3,
    }) as any;
    expect(n.warn_buffer_least_consumed_leg).toBeNull();
    expect(n.warn_buffer_least_consumed_share).toBeNull();
  });
});
describe("capacity pool overage cost estimate (price=null)", () => {
  it("paid coverage required but amount invisible; rates configurable", () => {
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0 }) as any;
    expect(ok.overage_storage_cost_cents_per_month).toBe(0);
    expect(ok.ops_overage_cost_cents_today).toBe(0);
    expect(ok.overage_total_estimated_cents_per_month).toBe(0);
    expect(ok.overage_cost_summary_zh).toContain("无超额成本");
    // 200MB used vs 100MB pool = 100MB overage; ops 2000 vs 1000.
    const r = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }))
        .concat([{ tier: "expanded", usedBytes: 200_000_000 - 6 * 32 * MiB + 2 * MiB }]),
      opsUsedToday: 2000,
    }) as any;
    expect(r.overage_bytes).toBe(100_000_000 + 2 * MiB);
    // default 50 cents/GB-mo: 0.1GB -> 5 cents; ops 1000 over x 15c/1k = 15c today.
    expect(r.overage_storage_cost_cents_per_month).toBeCloseTo((100_000_000 + 2 * MiB) / 1e9 * 50, 9);
    expect(r.ops_overage_today).toBe(1000);
    expect(r.ops_overage_cost_cents_today).toBeCloseTo(15, 9);
    expect(r.overage_total_estimated_cents_per_month).toBeCloseTo((100_000_000 + 2 * MiB) / 1e9 * 50 + 15 * 30, 9);
    expect(r.overage_cost_summary_zh).toContain("需收入覆盖");
    // Admin-configured rates drive estimate, not hardcoded.
    const c = meterCapacityPool({
      repos: r ? [{ tier: "expanded", usedBytes: 32 * MiB }] : [], opsUsedToday: 0,
      poolFreeBytes: 32 * MiB - 1_000_000_000 / 1000, poolRepoCapBytes: 64 * MiB,
      overageStorageCentsPerGbMonth: 100, overageOpsCentsPerThousand: 0,
    }) as any;
    expect(c.overage_storage_cents_per_gb_month).toBe(100);
    expect(c.overage_storage_cents_per_gb_month_configured).toBe(true);
    expect(c.overage_ops_cents_per_thousand_configured).toBe(true);
    // Invalid rates reject fail-closed, never silent default.
    expect(meterCapacityPool({ repos: [], opsUsedToday: 0, overageStorageCentsPerGbMonth: -1 } as any))
      .toMatchObject({ ok: false, reason: "invalid_overage_storage_rate", price: null });
    expect(meterCapacityPool({ repos: [], opsUsedToday: 0, overageOpsCentsPerThousand: 1.5 } as any))
      .toMatchObject({ ok: false, reason: "invalid_overage_ops_rate", price: null });
  });
});
describe("capacity pool income coverage (price=null)", () => {
  it("overage cost known but revenue coverage invisible", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const unknown = meterCapacityPool({ repos, opsUsedToday: 2000 }) as any;
    expect(unknown.overage_total_estimated_cents_per_month).toBeGreaterThan(0);
    expect(unknown.monthly_revenue_cents).toBeNull();
    expect(unknown.overage_income_coverage_state).toBe("revenue_unknown");
    expect(unknown.overage_income_covered).toBeNull();
    expect(unknown.overage_income_coverage_ratio).toBeNull();
    expect(unknown.overage_income_shortfall_cents_per_month).toBeNull();
    const cost = unknown.overage_total_estimated_cents_per_month;
    const short = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any) as any;
    expect(short.overage_income_coverage_state).toBe("shortfall");
    expect(short.overage_income_covered).toBe(false);
    expect(short.overage_income_coverage_ratio).toBeCloseTo(100 / cost, 9);
    expect(short.overage_income_shortfall_cents_per_month).toBeCloseTo(cost - 100, 9);
    expect(short.overage_income_surplus_cents_per_month).toBe(0);
    expect(short.overage_income_coverage_summary_zh).toContain("收入未覆盖");
    const covered = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100000 } as any) as any;
    expect(covered.overage_income_coverage_state).toBe("covered");
    expect(covered.overage_income_covered).toBe(true);
    expect(covered.overage_income_shortfall_cents_per_month).toBe(0);
    expect(covered.overage_income_surplus_cents_per_month).toBeCloseTo(100000 - cost, 9);
    const free = meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: 0 } as any) as any;
    expect(free.overage_income_coverage_state).toBe("no_overage_cost");
    expect(free.overage_income_covered).toBe(true);
    expect(free.overage_income_coverage_ratio).toBeNull();
    expect(meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: -1 } as any))
      .toMatchObject({ ok: false, reason: "invalid_monthly_revenue", price: null });
    expect(meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: 1.5 } as any))
      .toMatchObject({ ok: false, reason: "invalid_monthly_revenue", price: null });
  });
});
describe("capacity pool income burden + break-even (price=null)", () => {
  it("coverage ratio never said cost share of income / net / break-even target", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const unknown = meterCapacityPool({ repos, opsUsedToday: 2000 }) as any;
    const cost = unknown.overage_total_estimated_cents_per_month;
    expect(cost).toBeGreaterThan(0);
    expect(unknown.overage_break_even_monthly_revenue_cents).toBe(Math.ceil(cost));
    expect(unknown.overage_cost_share_of_revenue).toBeNull();
    expect(unknown.overage_income_net_cents_per_month).toBeNull();
    expect(unknown.overage_income_net_cents_per_year).toBeNull();
    const short = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any) as any;
    expect(short.overage_cost_share_of_revenue).toBeCloseTo(cost / 100, 9);
    expect(short.overage_income_net_cents_per_month).toBeCloseTo(100 - cost, 9);
    expect(short.overage_income_net_cents_per_year).toBeCloseTo((100 - cost) * 12, 9);
    const zero = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 0 } as any) as any;
    expect(zero.overage_cost_share_of_revenue).toBeNull();
    expect(zero.overage_income_net_cents_per_month).toBeCloseTo(-cost, 9);
    const free = meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: 500 } as any) as any;
    expect(free.overage_break_even_monthly_revenue_cents).toBe(0);
    expect(free.overage_cost_share_of_revenue).toBe(0);
    expect(free.overage_income_net_cents_per_month).toBe(500);
    expect(free.overage_income_net_cents_per_year).toBe(6000);
    expect(free.price).toBeNull();
  });
});
describe("capacity pool paid coverage legs (price=null)", () => {
  it("ops-only overage cost invisible to paid_coverage_required; waived rates fake-required", () => {
    // Ops-only: no storage overage, but ops cost > 0 needs income.
    const opsOnly = meterCapacityPool({ repos: [], opsUsedToday: 2000, monthlyRevenueCents: 0 } as any) as any;
    expect(opsOnly.overage_bytes).toBe(0);
    expect(opsOnly.overage_total_estimated_cents_per_month).toBeGreaterThan(0);
    expect(opsOnly.overage_income_coverage_state).toBe("shortfall");
    expect(opsOnly.paid_coverage_required).toBe(true);
    expect(opsOnly.paid_coverage_legs).toEqual(["ops"]);
    expect(opsOnly.paid_coverage_summary_zh).toContain("操作超额");
    // Storage overage with both rates waived to 0: cost 0, nothing to cover.
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const waived = meterCapacityPool({ repos, opsUsedToday: 2000, overageStorageCentsPerGbMonth: 0, overageOpsCentsPerThousand: 0 } as any) as any;
    expect(waived.overage_bytes).toBeGreaterThan(0);
    expect(waived.overage_total_estimated_cents_per_month).toBe(0);
    expect(waived.overage_income_coverage_state).toBe("no_overage_cost");
    expect(waived.paid_coverage_required).toBe(false);
    expect(waived.paid_coverage_legs).toEqual([]);
    expect(waived.paid_coverage_summary_zh).toContain("无需付费覆盖");
    // Both legs costing: both named, storage first.
    const both = meterCapacityPool({ repos, opsUsedToday: 2000 } as any) as any;
    expect(both.paid_coverage_required).toBe(true);
    expect(both.paid_coverage_legs).toEqual(["storage", "ops"]);
    expect(both.paid_coverage_summary_zh).toContain("储存超额");
    expect(both.paid_coverage_summary_zh).toContain("操作超额");
    expect(both.price).toBeNull();
  });
});
describe("capacity pool overage cost legs monthly share (price=null)", () => {
  it("storage monthly vs ops daily asymmetry hid which leg eats income", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const both = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any) as any;
    const storage = both.overage_storage_cost_cents_per_month;
    const opsMonthly = both.ops_overage_cost_cents_today * 30;
    expect(both.overage_ops_cost_cents_per_month).toBeCloseTo(opsMonthly, 9);
    expect(storage + both.overage_ops_cost_cents_per_month)
      .toBeCloseTo(both.overage_total_estimated_cents_per_month, 9);
    expect(both.overage_storage_cost_share_of_total)
      .toBeCloseTo(storage / both.overage_total_estimated_cents_per_month, 9);
    expect(both.overage_ops_cost_share_of_total)
      .toBeCloseTo(opsMonthly / both.overage_total_estimated_cents_per_month, 9);
    expect(both.overage_storage_cost_share_of_total + both.overage_ops_cost_share_of_total)
      .toBeCloseTo(1, 9);
    expect(both.overage_dominant_cost_leg)
      .toBe(storage >= opsMonthly ? "storage" : "ops");
    const free = meterCapacityPool({ repos: [], opsUsedToday: 0 } as any) as any;
    expect(free.overage_ops_cost_cents_per_month).toBe(0);
    expect(free.overage_storage_cost_share_of_total).toBeNull();
    expect(free.overage_ops_cost_share_of_total).toBeNull();
    expect(free.overage_dominant_cost_leg).toBeNull();
    expect(both.price).toBeNull();
  });
});
describe("capacity pool waived-rate cost summary (price=null)", () => {
  it("overage with rates waived to 0 must not claim income coverage needed", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const waived = meterCapacityPool({ repos, opsUsedToday: 2000, overageStorageCentsPerGbMonth: 0, overageOpsCentsPerThousand: 0 } as any) as any;
    expect(waived.overage_total_estimated_cents_per_month).toBe(0);
    expect(waived.paid_coverage_required).toBe(false);
    expect(waived.overage_cost_summary_zh).toContain("费率全免");
    expect(waived.overage_cost_summary_zh).toContain("无需收入覆盖");
    expect(waived.overage_cost_summary_zh).not.toContain("需收入覆盖（估算非账单）");
    // One leg waived, other costing: still needs coverage.
    const half = meterCapacityPool({ repos, opsUsedToday: 2000, overageStorageCentsPerGbMonth: 0 } as any) as any;
    expect(half.overage_total_estimated_cents_per_month).toBeGreaterThan(0);
    expect(half.overage_cost_summary_zh).toContain("需收入覆盖");
    expect(half.price).toBeNull();
  });
});
describe("capacity pool input exact shape (price=null)", () => {
  it("ghost keys and non-object input fail closed, never fake sellable", () => {
    const ghost = meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: 100, sellable: true, purchasable: true } as any) as any;
    expect(ghost).toMatchObject({ ok: false, reason: "unexpected_input_keys", price: null });
    const typo = meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenue: 100 } as any) as any;
    expect(typo).toMatchObject({ ok: false, reason: "unexpected_input_keys", price: null });
    for (const badInput of [null, undefined, 42, "x", []] as any[]) {
      const r = meterCapacityPool(badInput) as any;
      expect(r).toMatchObject({ ok: false, reason: "unexpected_input_keys", price: null });
    }
    const ok = meterCapacityPool({ repos: [], opsUsedToday: 0, monthlyRevenueCents: undefined } as any) as any;
    expect(ok.ok).toBe(true);
    expect(ok.price).toBeNull();
  });
});
describe("capacity pool income input bounds (price=null)", () => {
  it("unbounded revenue/rates/ops overflow derived income fields to Infinity", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    // Generous bounds still pass and stay finite.
    const ok = meterCapacityPool({ repos, opsUsedToday: 1_000_000_000,
      monthlyRevenueCents: 1_000_000_000_000,
      overageStorageCentsPerGbMonth: 1_000_000,
      overageOpsCentsPerThousand: 1_000_000 } as any) as any;
    expect(ok.ok).toBe(true);
    expect(Number.isFinite(ok.overage_total_estimated_cents_per_month)).toBe(true);
    expect(Number.isFinite(ok.overage_income_net_cents_per_year)).toBe(true);
    // Past bound / unsafe integer rejects fail-closed, never Infinity.
    expect(meterCapacityPool({ repos, opsUsedToday: 0,
      monthlyRevenueCents: 1_000_000_000_001 } as any))
      .toMatchObject({ ok: false, reason: "invalid_monthly_revenue", price: null });
    expect(meterCapacityPool({ repos, opsUsedToday: 0,
      monthlyRevenueCents: Number.MAX_SAFE_INTEGER + 1 } as any))
      .toMatchObject({ ok: false, reason: "invalid_monthly_revenue", price: null });
    expect(meterCapacityPool({ repos, opsUsedToday: 0,
      overageStorageCentsPerGbMonth: 1_000_001 } as any))
      .toMatchObject({ ok: false, reason: "invalid_overage_storage_rate", price: null });
    expect(meterCapacityPool({ repos, opsUsedToday: 0,
      overageOpsCentsPerThousand: 1_000_001 } as any))
      .toMatchObject({ ok: false, reason: "invalid_overage_ops_rate", price: null });
    expect(meterCapacityPool({ repos, opsUsedToday: 1_000_000_001 } as any))
      .toMatchObject({ ok: false, reason: "invalid_ops_used", price: null });
    expect(ok.price).toBeNull();
  });
});
describe("capacity pool break-even per expanded repo (price=null)", () => {
  it("total break-even hid what each paid repo must contribute", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const r = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any) as any;
    const cost = r.overage_total_estimated_cents_per_month;
    expect(cost).toBeGreaterThan(0);
    expect(r.overage_break_even_cents_per_expanded_repo_month).toBeCloseTo(cost / 6, 9);
    expect(r.overage_income_shortfall_cents_per_expanded_repo_month)
      .toBeCloseTo(r.overage_income_shortfall_cents_per_month / 6, 9);
    // No paid repos: per-repo honestly null, never fake 0/div0.
    const freeOnly = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 100 } as any) as any;
    expect(freeOnly.overage_total_estimated_cents_per_month).toBeGreaterThan(0);
    expect(freeOnly.overage_break_even_cents_per_expanded_repo_month).toBeNull();
    expect(freeOnly.overage_income_shortfall_cents_per_expanded_repo_month).toBeNull();
    // No cost: break-even per repo honest 0; revenue unknown: shortfall null.
    const idle = meterCapacityPool({ repos: [{ tier: "expanded", usedBytes: MiB }], opsUsedToday: 0 } as any) as any;
    expect(idle.overage_break_even_cents_per_expanded_repo_month).toBe(0);
    const unknown = meterCapacityPool({ repos, opsUsedToday: 2000 } as any) as any;
    expect(unknown.overage_income_shortfall_cents_per_expanded_repo_month).toBeNull();
    expect(unknown.overage_break_even_cents_per_expanded_repo_month).toBeGreaterThan(0);
    expect(r.price).toBeNull();
  });
});
describe("capacity pool revenue per expanded repo (price=null)", () => {
  it("break-even per repo hid actual revenue/surplus/net per repo", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
    const r = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 60000 } as any) as any;
    expect(r.monthly_revenue_cents_per_expanded_repo).toBeCloseTo(10000, 9);
    expect(r.overage_income_surplus_cents_per_expanded_repo_month)
      .toBeCloseTo(r.overage_income_surplus_cents_per_month / 6, 9);
    expect(r.overage_income_net_cents_per_expanded_repo_month)
      .toBeCloseTo(r.overage_income_net_cents_per_month / 6, 9);
    const freeOnly = meterCapacityPool({
      repos: Array.from({ length: 6 }, () => ({ tier: "free", usedBytes: 32 * MiB })),
      opsUsedToday: 2000, monthlyRevenueCents: 60000 } as any) as any;
    expect(freeOnly.monthly_revenue_cents_per_expanded_repo).toBeNull();
    expect(freeOnly.overage_income_surplus_cents_per_expanded_repo_month).toBeNull();
    expect(freeOnly.overage_income_net_cents_per_expanded_repo_month).toBeNull();
    const unknown = meterCapacityPool({ repos, opsUsedToday: 2000 } as any) as any;
    expect(unknown.monthly_revenue_cents_per_expanded_repo).toBeNull();
    expect(unknown.overage_income_surplus_cents_per_expanded_repo_month).toBeNull();
    expect(unknown.overage_income_net_cents_per_expanded_repo_month).toBeNull();
    expect(r.price).toBeNull();
  });
});
describe("capacity pool strict input precheck (price=null)", () => {
  it("exact shape passes; symbol ghost keys, sparse rows, bad types fail closed", async () => {
    const { validateCapacityPoolInputStrict } =
      await import("../../src/lib/capacity-pool-core");
    expect(validateCapacityPoolInputStrict({
      repos: [{ tier: "free", usedBytes: MiB }], opsUsedToday: 3,
      logicalQuotas: [4 * MiB], poolWarnRatio: 0.5,
      monthlyRevenueCents: null,
    })).toEqual({ ok: true, price: null });
    // Symbol ghost key: invisible to Object.keys metering gate.
    expect(validateCapacityPoolInputStrict({
      repos: [], opsUsedToday: 0, [Symbol("sellable")]: true,
    } as any)).toMatchObject({ ok: false, reason: "unexpected_input_keys", price: null });
    expect(validateCapacityPoolInputStrict({ repos: [], opsUsedToday: 0, sellable: true } as any))
      .toMatchObject({ ok: false, reason: "unexpected_input_keys" });
    expect(validateCapacityPoolInputStrict({ opsUsedToday: 0 } as any))
      .toMatchObject({ ok: false, reason: "unexpected_input_keys" });
    const sparse = new Array(2); sparse[1] = { tier: "free", usedBytes: 0 };
    expect(validateCapacityPoolInputStrict({ repos: sparse, opsUsedToday: 0 }))
      .toMatchObject({ ok: false, reason: "invalid_repo_row" });
    expect(validateCapacityPoolInputStrict({
      repos: [{ tier: "free", usedBytes: 1.5 }], opsUsedToday: 0 }))
      .toMatchObject({ ok: false, reason: "invalid_repo_row" });
    expect(validateCapacityPoolInputStrict({
      repos: [{ tier: "free", usedBytes: 0, quotaBytes: 9 }], opsUsedToday: 0 } as any))
      .toMatchObject({ ok: false, reason: "invalid_repo_row" });
    expect(validateCapacityPoolInputStrict({ repos: [], opsUsedToday: -1 }))
      .toMatchObject({ ok: false, reason: "invalid_ops_used" });
    expect(validateCapacityPoolInputStrict({
      repos: [], opsUsedToday: 0, logicalQuotas: [Number.MAX_SAFE_INTEGER + 1] }))
      .toMatchObject({ ok: false, reason: "invalid_logical_quotas" });
    expect(validateCapacityPoolInputStrict({
      repos: [], opsUsedToday: 0, poolFreeBytes: "100MB" } as any))
      .toMatchObject({ ok: false, reason: "invalid_setting", price: null });
    for (const badInput of [null, 42, "x", []] as any[]) {
      expect(validateCapacityPoolInputStrict(badInput).ok).toBe(false);
    }
  });
});
