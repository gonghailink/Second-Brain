import { describe, expect, it } from "vitest";
import { evaluateRevenueAllocationTotal, planRevenueAllocationTotal } from "../../src/lib/revenue-allocation-total-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-allocation-total.js";
import { readFileSync } from "node:fs";
const good = { recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5, agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0 };
describe("revenue allocation total", () => {
  it("plan aggregates fuel+ledger+allocation, price null", () => {
    const p = planRevenueAllocationTotal();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.faces).toEqual(["revenue_fuel","revenue_ledger_acceptance","income_allocation_acceptance"]);
    expect(p.candidate_shares_sum).toBe(100); expect(p.cashout_units).toBe(0);
    expect(p.pending).toContain("final_price");
  });
  it("balanced total passes all cross checks", () => {
    const r = evaluateRevenueAllocationTotal(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    expect(r.platform_net_units).toBe(86); expect(r.price).toBeNull();
  });
  it("drift fails loudly, garbage throws", () => {
    expect(evaluateRevenueAllocationTotal({ ...good, cashout_units: 1 }).failed_checks).toContain("cashout_zero");
    expect(evaluateRevenueAllocationTotal({ ...good, running_cost_units: 934.4 }).accepted).toBe(false);
    expect(() => evaluateRevenueAllocationTotal("x" as never)).toThrow();
  });
  it("allocation buckets pinned to candidate shares, swap fails", () => {
    // running/owner swapped: sum, survival-majority edge and
    // owner cap all still pass upstream, only the pin catches it
    const swapped = { ...good, running_cost_units: 8.6, development_units: 43, survival_reserve_units: 17.2, owner_living_units: 17.2 };
    expect(evaluateRevenueAllocationTotal(swapped).failed_checks).toContain("allocation_buckets_pinned");
    const drifted = { ...good, running_cost_units: 43, development_units: 17.2 };
    expect(evaluateRevenueAllocationTotal(drifted).failed_checks).toContain("allocation_buckets_pinned");
    const r = evaluateRevenueAllocationTotal(good);
    expect(r.check_results.find((c) => c.name === "allocation_buckets_pinned")?.pass).toBe(true);
    expect(r.allocation_buckets).toEqual({ running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0 });
  });
  it("frontend pins each bucket share, faces, checks, priority", () => {
    const p = planRevenueAllocationTotal();
    expect(p.checks).toContain("allocation_buckets_pinned");
    expect(() => fe.validateRevenueAllocationTotal({ ...p, candidate_shares: { ...p.candidate_shares, running_costs: 10, owner_living_small_share: 40 } })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, candidate_shares: { ...p.candidate_shares, cashout: 5 } })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, faces: ["revenue_fuel", "revenue_fuel", "revenue_fuel"] })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, checks: p.checks.slice(1) })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, allocation_priority: [...p.allocation_priority].reverse() })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, allocatable: "cash" })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, sellable: 1 })).toThrow();
    expect(fe.renderRevenueAllocationTotal(p)).toContain("运行成本40%");
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueAllocationTotal();
    expect(fe.validateRevenueAllocationTotal(p)).toBe(p);
    expect(() => fe.validateRevenueAllocationTotal({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueAllocationTotal({ ...p, candidate_shares_sum: 99 })).toThrow();
    expect(fe.renderRevenueAllocationTotal(p)).toContain("收入分配总核");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-allocation-total-head"');
    expect(html).toContain("js/membership-revenue-allocation-total.js");
  });
});
