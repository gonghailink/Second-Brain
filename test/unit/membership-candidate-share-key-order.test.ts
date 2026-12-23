import { describe, expect, it } from "vitest";
import { planRevenueAllocationTotal } from "../../src/lib/revenue-allocation-total-core";
import { planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planRevenueFuel } from "../../src/lib/revenue-fuel-core";
// @ts-ignore frontend CJS
import allocFe from "../../public/js/membership-revenue-allocation-total.js";
// @ts-ignore frontend CJS
import finalFe from "../../public/js/membership-revenue-final-acceptance.js";
// @ts-ignore frontend CJS
import fuelFe from "../../public/js/membership-revenue-fuel.js";
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
const withShares = (r: any, shares: any) => ({ ...r, candidate_shares: shares });
describe("candidate shares exact key order 候选份额键序精确三面 (price=null)", () => {
  it("allocation total rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueAllocationTotal() as any;
    expect(r.price).toBeNull();
    const a = r.candidate_shares;
    expect(() => allocFe.validateRevenueAllocationTotal(r)).not.toThrow();
    expect(() => allocFe.validateRevenueAllocationTotal(withShares(r, reversed(a)))).toThrow();
    expect(() => allocFe.validateRevenueAllocationTotal(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => allocFe.validateRevenueAllocationTotal(withShares(r, [40, 30, 20, 10, 0]))).toThrow();
  });
  it("final acceptance rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueFinalAcceptance() as any;
    expect(r.price).toBeNull();
    const a = r.candidate_shares;
    expect(() => finalFe.validateRevenueFinalAcceptance(r)).not.toThrow();
    expect(() => finalFe.validateRevenueFinalAcceptance(withShares(r, reversed(a)))).toThrow();
    expect(() => finalFe.validateRevenueFinalAcceptance(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => finalFe.validateRevenueFinalAcceptance(withShares(r, [40, 30, 20, 10, 0]))).toThrow();
  });
  it("fuel rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueFuel() as any;
    expect(r.price).toBeNull();
    const a = r.candidate_shares;
    expect(() => fuelFe.validateRevenueFuel(r)).not.toThrow();
    expect(() => fuelFe.validateRevenueFuel(withShares(r, reversed(a)))).toThrow();
    expect(() => fuelFe.validateRevenueFuel(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => fuelFe.validateRevenueFuel(withShares(r, [40, 30, 20, 10, 0]))).toThrow();
  });
});
