import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
// JSON callers send null for "unknown / not set" — the income
// face itself reports unknown revenue as honest null, yet
// monthlyRevenueCents:null (and every other optional setting /
// logicalQuotas null) was rejected outright, unlike the
// house null=absence口径 in auto-tier/pricing cores. Null
// optional = absent (defaults, revenue unknown); real values
// still validated fail-closed, values stay configurable.
const MiB = 1024 * 1024;
const repos = () => Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * MiB }));
describe("capacity null absence (price=null)", () => {
  it("null revenue = unknown, null settings = defaults, null quotas = absent", () => {
    const r: any = meterCapacityPool({
      repos: repos(), opsUsedToday: 2000, logicalQuotas: null,
      poolFreeBytes: null, poolMaxRepos: null, poolFreeOpsPerDay: null,
      poolRepoCapBytes: null, freeQuotaBytes: null, poolWarnRatio: null,
      overageStorageCentsPerGbMonth: null, overageOpsCentsPerThousand: null,
      monthlyRevenueCents: null,
    } as any);
    expect(r.ok).not.toBe(false);
    expect(r.monthly_revenue_cents).toBeNull();
    expect(r.overage_income_coverage_state).toBe("revenue_unknown");
    expect(r.overage_storage_cents_per_gb_month).toBe(50);
    expect(r.overage_storage_cents_per_gb_month_configured).toBe(false);
    expect(r.overage_ops_cents_per_thousand_configured).toBe(false);
    expect(r.price).toBeNull();
    const bare: any = meterCapacityPool({ repos: repos(), opsUsedToday: 2000 } as any);
    expect(r.overage_total_estimated_cents_per_month)
      .toBe(bare.overage_total_estimated_cents_per_month);
  });
  it("route null quotas/options/revenue meter as absent", async () => {
    const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
    const b = buildCockpitBackendsBatch10({} as any)["membership-switch"]!;
    const r: any = await b.capacity_pool(repos(), 2000, null,
      { monthlyRevenueCents: null }, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.monthly_revenue_cents).toBeNull();
    const r2: any = await b.capacity_pool(repos(), 2000, null, null, { session: admin });
    expect(r2.ok).toBe(true);
    expect(r2.price).toBeNull();
  });
  it("real invalid values still reject fail-closed", () => {
    for (const bad of [
      { monthlyRevenueCents: -1 }, { monthlyRevenueCents: "100" },
      { poolFreeBytes: 0 }, { poolWarnRatio: 2 },
      { overageStorageCentsPerGbMonth: -5 }, { logicalQuotas: [null] },
    ]) {
      const r: any = meterCapacityPool({ repos: repos(), opsUsedToday: 0, ...bad } as any);
      expect(r.ok).toBe(false);
    }
  });
});
