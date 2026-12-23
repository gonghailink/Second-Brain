import { describe, expect, it } from "vitest";
import { evaluateRevenueFinalAcceptance, planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-final-acceptance.js";
import { readFileSync } from "node:fs";

describe("revenue final acceptance", () => {
  it("plan: closing checks + pending reserved, price null", () => {
    const p = planRevenueFinalAcceptance();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.checks).toContain("ledger_accepted");
    expect(p.checks).toContain("fuel_allocation_pass");
    expect(p.checks).toContain("no_cashout");
    expect(p.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(p.cost_exposed).toBe(false);
    expect(p.shares_are_candidate_not_final).toBe(true);
  });
  it("ledger + fuel allocation closing accepted, survival separate", () => {
    const r = evaluateRevenueFinalAcceptance({
      counts: { annual: 10, monthly: 5 },
      monthly_burn_units: 1,
      addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
    });
    expect(r.accepted).toBe(true);
    expect(r.failed_checks).toEqual([]);
    // inflow pool fully accounted: deferred slice + recognised allocation
    expect(r.allocation.allocated_units).toBeCloseTo(r.totals.cash_units, 3);
    expect(r.allocation.cashout_units).toBe(0);
    expect(r.price).toBeNull();
  });
  it("cashout / owner-first allocation fails loudly, garbage throws", () => {
    const r = evaluateRevenueFinalAcceptance({
      counts: { annual: 10 },
      monthly_burn_units: 1,
      addon_rows: [],
      allocation_shares: { running_costs: 5, development_token: 0, survival_reserve: 0, owner_living_small_share: 60, cashout: 35 },
    });
    expect(r.accepted).toBe(false);
    expect(r.failed_checks).toContain("no_cashout");
    expect(r.failed_checks).toContain("fuel_allocation_pass");
    const drift = evaluateRevenueFinalAcceptance({
      counts: { annual: 10, monthly: 5 }, monthly_burn_units: 1,
      addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
      allocation_shares: { running_costs: 1, development_token: 1, survival_reserve: 1, owner_living_small_share: 20, cashout: 0 },
    });
    expect(drift.accepted).toBe(false);
    expect(drift.failed_checks).toContain("allocation_shares_reverified");
    expect(() => evaluateRevenueFinalAcceptance({ counts: {}, monthly_burn_units: 1, addon_rows: [] })).toThrow();
    expect(() => evaluateRevenueFinalAcceptance("x" as never)).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueFinalAcceptance();
    expect(fe.validateRevenueFinalAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueFinalAcceptance({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueFinalAcceptance({ ...p, pending: [] })).toThrow();
    expect(fe.renderRevenueFinalAcceptance(p)).toContain("收入验收收尾");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-final-acceptance-head"');
    expect(html).toContain("js/membership-revenue-final-acceptance.js");
  });
});
