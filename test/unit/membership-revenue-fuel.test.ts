import { describe, expect, it } from "vitest";
import { planRevenueFuel, evaluateRevenueFuel, evaluateAllocationShares } from "../../src/lib/revenue-fuel-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-revenue-fuel.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("revenue fuel audit: revenue is fuel, not cash-out (price=null)", () => {
  it("plan: survival-first priority, candidate shares sum 100, cash-out zero", () => {
    const r = planRevenueFuel() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.revenue_is_fuel_not_cashout).toBe(true);
    expect(r.permanent_operation).toBe(true);
    expect(r.survival_first).toBe(true);
    expect(r.allocation_priority).toEqual([
      "deferred_liability_reserve", "running_costs", "development_token",
      "survival_reserve", "owner_living_small_share",
    ]);
    const total = r.candidate_shares.running_costs + r.candidate_shares.development_token
      + r.candidate_shares.survival_reserve + r.candidate_shares.owner_living_small_share
      + r.candidate_shares.cashout;
    expect(total).toBe(100);
    expect(r.candidate_shares.cashout).toBe(0);
    expect(r.candidate_shares.owner_living_small_share).toBeLessThanOrEqual(20);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.public_paid_costs_pass_through).toBe(true);
    expect(r.never_rent_capacity_for_users).toBe(true);
    expect(r.sellable).toBe(0);
    expect(r.transactions).toBe(0);
  });

  it("evaluate: healthy allocation passes; owner-first / cash-out / over-alloc fail verdicts", () => {
    const ok = evaluateRevenueFuel({
      recognised_units: 100, deferred_liability_units: 30, running_cost_units: 25,
      development_units: 20, survival_reserve_units: 15, owner_living_units: 10, cashout_units: 0,
    }) as any;
    expect(ok.fuel_units).toBe(45);
    expect(ok.fuel_ratio).toBe(0.45);
    expect(ok.allocated_units).toBe(100);
    expect(ok.unallocated_units).toBe(0);
    expect(ok.checks.survival_before_owner).toBe(true);
    expect(ok.checks.owner_share_small).toBe(true);
    expect(ok.checks.no_cashout).toBe(true);
    expect(ok.checks.within_recognised).toBe(true);
    expect(ok.verdict).toBe("pass");

    const badAlloc = evaluateRevenueFuel({
      recognised_units: 100, deferred_liability_units: 0, running_cost_units: 5,
      development_units: 0, survival_reserve_units: 0, owner_living_units: 60, cashout_units: 50,
    }) as any;
    expect(badAlloc.checks.survival_before_owner).toBe(false);
    expect(badAlloc.checks.owner_share_small).toBe(false);
    expect(badAlloc.checks.no_cashout).toBe(false);
    expect(badAlloc.checks.within_recognised).toBe(false);
    expect(badAlloc.verdict).toBe("fail");
  });


  it("units mirror share discipline: fuel minority / owner biggest / zero dev fail verdict", () => {
    for (const drift of [
      { recognised_units: 1000, deferred_liability_units: 900, running_cost_units: 5, development_units: 5, survival_reserve_units: 80, owner_living_units: 10, cashout_units: 0 },
      { recognised_units: 100, deferred_liability_units: 10, running_cost_units: 30, development_units: 25, survival_reserve_units: 15, owner_living_units: 20, cashout_units: 0 },
      { recognised_units: 100, deferred_liability_units: 10, running_cost_units: 60, development_units: 0, survival_reserve_units: 20, owner_living_units: 10, cashout_units: 0 },
    ]) {
      const r = evaluateRevenueFuel(drift) as any;
      expect(r.verdict).toBe("fail");
    }
    const ok = evaluateRevenueFuel({ recognised_units: 100, deferred_liability_units: 30, running_cost_units: 25, development_units: 20, survival_reserve_units: 15, owner_living_units: 10, cashout_units: 0 }) as any;
    expect(ok.checks.survival_buckets_positive).toBe(true);
    expect(ok.checks.fuel_majority).toBe(true);
    expect(ok.checks.owner_last_smallest).toBe(true);
    expect(ok.verdict).toBe("pass");
  });

  it("units mirror owner cap on allocatable, not diluted by recognised", () => {
    // Shares cap owner at 20% of allocatable; units capped only
    // owner/recognised, so inflating recognised diluted a 23.4%
    // owner slice of allocatable into a pass.
    const diluted = evaluateRevenueFuel({ recognised_units: 200, deferred_liability_units: 1, running_cost_units: 45, development_units: 45, survival_reserve_units: 41, owner_living_units: 40, cashout_units: 0 }) as any;
    expect(diluted.checks.owner_share_small).toBe(true);
    expect(diluted.checks.owner_share_of_allocatable_small).toBe(false);
    expect(diluted.owner_share_of_allocatable).toBeCloseTo(0.2339, 4);
    expect(diluted.failed_checks).toContain("owner_share_of_allocatable_small");
    expect(diluted.verdict).toBe("fail");
    const boundary = evaluateRevenueFuel({ recognised_units: 200, deferred_liability_units: 10, running_cost_units: 40, development_units: 40, survival_reserve_units: 40, owner_living_units: 30, cashout_units: 0 }) as any;
    expect(boundary.checks.owner_share_of_allocatable_small).toBe(true);
    expect(boundary.failed_checks).toEqual([]);
    expect(boundary.verdict).toBe("pass");
  });

  it("evaluate: garbage throws (negative / NaN / zero recognised / missing)", () => {
    const base = {
      recognised_units: 100, deferred_liability_units: 30, running_cost_units: 25,
      development_units: 20, survival_reserve_units: 15, owner_living_units: 10, cashout_units: 0,
    };
    expect(() => evaluateRevenueFuel({ ...base, recognised_units: 0 })).toThrow();
    expect(() => evaluateRevenueFuel({ ...base, running_cost_units: -1 })).toThrow();
    expect(() => evaluateRevenueFuel({ ...base, development_units: Number.NaN })).toThrow();
    expect(() => evaluateRevenueFuel(null as any)).toThrow();
    expect(() => evaluateRevenueFuel({ recognised_units: 100 } as any)).toThrow();
  });

  it("shares reverify: sum100/cashout0/owner<=20/survival positive/fuel majority/owner last", () => {
    const ok = evaluateAllocationShares({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 }) as any;
    expect(ok.accepted).toBe(true); expect(ok.failed_checks).toEqual([]);
    expect(ok.candidate_exact).toBe(true); expect(ok.shares_are_candidate_not_final).toBe(true);
    for (const drift of [
      { running_costs: 1, development_token: 1, survival_reserve: 1, owner_living_small_share: 20, cashout: 0 },
      { running_costs: 90, development_token: 0, survival_reserve: 0, owner_living_small_share: 10, cashout: 0 },
      { running_costs: 30, development_token: 30, survival_reserve: 20, owner_living_small_share: 20, cashout: 0 },
      { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 5, cashout: 5 },
    ]) {
      const r = evaluateAllocationShares(drift) as any;
      expect(r.accepted).toBe(false); expect(r.failed_checks.length).toBeGreaterThan(0);
    }
    expect(() => evaluateAllocationShares({ running_costs: -1 } as any)).toThrow();
    expect(() => evaluateAllocationShares(null as any)).toThrow();
  });

  it("backend whitelist face + frontend bad payload fail-closed + homepage section", async () => {
    expect((UI_WHITELIST as any)["membership-switch"]).toContain("revenue_fuel");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].revenue_fuel({ session: member });
    expect(r.revenue_is_fuel_not_cashout).toBe(true);
    expect(r.price).toBeNull();
    expect(client.renderRevenueFuel(r)).toContain("收入燃料");
    expect(() => client.validateRevenueFuel({ ...r, price: 200 })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, revenue_is_fuel_not_cashout: false })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, candidate_shares: { ...r.candidate_shares, cashout: 10 } })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, candidate_shares: { running_costs: 90, development_token: 0, survival_reserve: 0, owner_living_small_share: 10, cashout: 0 } })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, shares_are_candidate_not_final: false })).toThrow();
    expect(() => client.validateRevenueFuel({ ...r, allocation_priority: [...r.allocation_priority].reverse() })).toThrow();
    expect(r.owner_last_smallest).toBe(true);
    expect(() => client.validateRevenueFuel({ ...r, owner_last_smallest: false })).toThrow();
    expect(client.renderRevenueFuel(r)).toContain("店主份额不超过20%且最小最后");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-fuel-head"');
    expect(html).toContain("js/membership-revenue-fuel.js");
  });
});
