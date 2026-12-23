import { describe, expect, it } from "vitest";
import { evaluateRevenueFinalAcceptance, planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planRevenueFuel } from "../../src/lib/revenue-fuel-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-final-acceptance.js";
const good = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
};
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
describe("candidate shares backend key order named on final face (price=null)", () => {
  it("final backend names allocation_shares_exact_key_order; reordered/ghost/array fail by name", () => {
    const a: any = planRevenueFuel().candidate_shares;
    expect(planRevenueFinalAcceptance().checks).toContain("allocation_shares_exact_key_order");
    const ok = evaluateRevenueFinalAcceptance({ ...good, allocation_shares: a });
    expect(ok.accepted).toBe(true);
    expect(ok.check_results.find((c) => c.name === "allocation_shares_exact_key_order")?.pass).toBe(true);
    for (const bad of [reversed(a), { ...a, ghost_bucket: 0 }, [40, 30, 20, 10, 0]]) {
      const r = evaluateRevenueFinalAcceptance({ ...good, allocation_shares: bad as never });
      expect(r.accepted).toBe(false);
      expect(r.failed_checks).toContain("allocation_shares_exact_key_order");
      expect(r.price).toBeNull();
    }
  });
  it("frontend exact check list includes the named key-order check", () => {
    const p = planRevenueFinalAcceptance();
    expect(fe.validateRevenueFinalAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueFinalAcceptance({ ...p, checks: p.checks.filter((c: string) => c !== "allocation_shares_exact_key_order") })).toThrow();
  });
});
