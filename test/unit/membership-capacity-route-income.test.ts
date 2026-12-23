import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// Route wiring gap: capacity_pool forwarded only repos/ops/
// quotas, so monthlyRevenueCents and every admin-configurable
// pool setting (掌舵人 2026-12-23 数值不要写死) could never
// reach the core — income face was permanently revenue_unknown
// through the real route. Options ride as 4th arg (ctx last).
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const b = () => buildCockpitBackendsBatch10({} as any)["membership-switch"]!;
const overRepos = [
  { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
  { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
  { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
  { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
];

describe("capacity_pool route income/settings wiring (price=null)", () => {
  it("monthly revenue + configured rates reach core via 4th arg", async () => {
    const r: any = await b().capacity_pool(overRepos, 2000, undefined, {
      monthlyRevenueCents: 100000,
      overageStorageCentsPerGbMonth: 60,
      poolWarnRatio: 0.5,
    }, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.monthly_revenue_cents).toBe(100000);
    expect(r.overage_income_coverage_state).toBe("covered");
    expect(r.overage_storage_cents_per_gb_month).toBe(60);
    expect(r.overage_storage_cents_per_gb_month_configured).toBe(true);
    expect(r.pool_warn_ratio).toBe(0.5);
    expect(r.price).toBeNull();
  });
  it("omitted options keep revenue honestly unknown; member still admin_only", async () => {
    const r: any = await b().capacity_pool(overRepos, 2000, undefined, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.monthly_revenue_cents).toBeNull();
    expect(r.overage_income_coverage_state).toBe("revenue_unknown");
    const m: any = await b().capacity_pool(overRepos, 2000, undefined,
      { monthlyRevenueCents: 1 }, { session: member });
    expect(m).toEqual({ ok: false, reason: "admin_only", price: null });
  });
  it("ghost keys / non-object options fail-closed, positional wins", async () => {
    for (const opts of [{ sellable: true }, { monthlyRevenue: 5 }, 42, "x", [1]]) { // null options=absence
      const r: any = await b().capacity_pool([], 0, undefined, opts, { session: admin });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unexpected_input_keys");
      expect(r.price).toBeNull();
    }
    const r: any = await b().capacity_pool([], 0, undefined,
      { repos: overRepos, opsUsedToday: 9999, monthlyRevenueCents: 7 },
      { session: admin });
    expect(r.ok).toBe(true);
    expect(r.repo_count).toBe(0);
    expect(r.ops_used_today).toBe(0);
    expect(r.monthly_revenue_cents).toBe(7);
  });
});
