import { describe, expect, it } from "vitest";
import { evaluateIncomeAllocation, planIncomeAllocationAcceptance } from "../../src/lib/income-allocation-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-income-allocation-acceptance.js";
import { readFileSync } from "node:fs";

const good = {
  recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5,
  agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14,
  running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2,
  owner_living_units: 8.6, cashout_units: 0,
};

describe("income allocation acceptance", () => {
  it("plan: recognized-only allocatable, platform 60-70, price null", () => {
    const p = planIncomeAllocationAcceptance();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.allocatable).toBe("recognized_only");
    expect(p.deferred_allocated).toBe(false); expect(p.refunded_allocated).toBe(false);
    expect(p.platform_share_pct).toEqual({ low: 60, high: 70 });
    expect(p.cashout_units).toBe(0); expect(p.cost_exposed).toBe(false);
    expect(p.shares_are_candidate_not_final).toBe(true);
  });
  it("balanced allocation passes: agent remainder + survival buckets = recognized", () => {
    const r = evaluateIncomeAllocation(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    expect(r.platform_net_units).toBe(86);
    expect(r.platform_share_of_agent_pct).toBe(65);
    expect(r.price).toBeNull();
  });
  it("allocating deferred / platform under 60 / cashout fails loudly, garbage throws", () => {
    expect(evaluateIncomeAllocation({ ...good, running_cost_units: 934.4 }).failed_checks).toContain("buckets_equal_platform_net");
    expect(evaluateIncomeAllocation({ ...good, platform_from_agent_units: 20, agent_share_units: 20, running_cost_units: 32, development_units: 24, survival_reserve_units: 16, owner_living_units: 8 }).failed_checks).toContain("platform_share_60_70");
    expect(evaluateIncomeAllocation({ ...good, cashout_units: 1 }).failed_checks).toContain("cashout_zero");
    expect(() => evaluateIncomeAllocation({ ...good, recognized_units: -1 })).toThrow();
    expect(() => evaluateIncomeAllocation("x" as never)).toThrow();
  });
  it("owner share small AND last: owner bigger than reserve / zero reserve fails, boundary passes", () => {
    // platform net 86: owner 17.2 = exactly 20% but bigger than reserve 8.6
    const big = evaluateIncomeAllocation({ ...good, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 8.6, owner_living_units: 17.2 });
    expect(big.accepted).toBe(false); expect(big.failed_checks).toContain("owner_share_small_last");
    expect(big.owner_share_of_platform_net).toBe(0.2);
    // zero survival reserve, owner within 20%: survival-first broken
    const noReserve = evaluateIncomeAllocation({ ...good, running_cost_units: 43, development_units: 34.4, survival_reserve_units: 0, owner_living_units: 8.6 });
    expect(noReserve.accepted).toBe(false); expect(noReserve.failed_checks).toContain("survival_buckets_positive");
    // owner exactly reserve is not strictly last-smallest (mirrors fuel core)
    const tied = evaluateIncomeAllocation({ ...good, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 12.9, owner_living_units: 12.9 });
    expect(tied.failed_checks).toContain("owner_share_small_last");
    expect(evaluateIncomeAllocation(good).owner_share_of_platform_net).toBe(0.1);
    const p = planIncomeAllocationAcceptance();
    expect(p.owner_last_smallest).toBe(true); expect(p.owner_share_max).toBe(0.2);
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planIncomeAllocationAcceptance();
    expect(fe.validateIncomeAllocationAcceptance(p)).toBe(p);
    expect(() => fe.validateIncomeAllocationAcceptance({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateIncomeAllocationAcceptance({ ...p, deferred_allocated: true })).toThrow();
    expect(() => fe.validateIncomeAllocationAcceptance({ ...p, owner_share_max: 0.5 })).toThrow();
    expect(() => fe.validateIncomeAllocationAcceptance({ ...p, owner_last_smallest: false })).toThrow();
    expect(() => fe.validateIncomeAllocationAcceptance({ ...p, allocation_priority: ["owner_living_small_share", "running_costs", "development_token", "survival_reserve"] })).toThrow();
    expect(fe.renderIncomeAllocationAcceptance(p)).toContain("收入分配验收");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-income-allocation-acceptance-head"');
    expect(html).toContain("js/membership-income-allocation-acceptance.js");
  });
});
