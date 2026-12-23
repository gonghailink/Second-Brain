import { describe, expect, it } from "vitest";
import { planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import sameFe from "../../public/js/membership-revenue-same-ledger.js";
// @ts-ignore frontend CJS
import renewalFe from "../../public/js/membership-revenue-renewal-ledger.js";
// @ts-ignore frontend CJS
import trueFe from "../../public/js/membership-revenue-true-close.js";
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
const withShares = (r: any, shares: any) => ({
  ...r,
  derived_allocation: { ...r.derived_allocation, actual_shares_of_platform_net: shares },
});
describe("dual-book actual shares exact key order 双账份额键序精确本体面 (price=null)", () => {
  it("same ledger rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueSameLedger() as any;
    expect(r.price).toBeNull(); expect(r.accepted).toBe(true);
    const a = r.derived_allocation.actual_shares_of_platform_net;
    expect(() => sameFe.validateRevenueSameLedger(r)).not.toThrow();
    expect(() => sameFe.validateRevenueSameLedger(withShares(r, reversed(a)))).toThrow();
    expect(() => sameFe.validateRevenueSameLedger(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => sameFe.validateRevenueSameLedger(withShares(r, [0.4, 0.3, 0.2, 0.1, 0]))).toThrow();
  });
  it("renewal ledger rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueRenewalLedger() as any;
    expect(r.price).toBeNull(); expect(r.accepted).toBe(true);
    const a = r.derived_allocation.actual_shares_of_platform_net;
    expect(() => renewalFe.validateRevenueRenewalLedger(r)).not.toThrow();
    expect(() => renewalFe.validateRevenueRenewalLedger(withShares(r, reversed(a)))).toThrow();
    expect(() => renewalFe.validateRevenueRenewalLedger(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => renewalFe.validateRevenueRenewalLedger(withShares(r, [0.4, 0.3, 0.2, 0.1, 0]))).toThrow();
  });
  it("true close rejects reordered/ghost/array shares, accepts canonical", () => {
    const r = planRevenueTrueClose() as any;
    expect(r.price).toBeNull(); expect(r.accepted).toBe(true);
    const a = r.derived_allocation.actual_shares_of_platform_net;
    expect(() => trueFe.validateRevenueTrueClose(r)).not.toThrow();
    expect(() => trueFe.validateRevenueTrueClose(withShares(r, reversed(a)))).toThrow();
    expect(() => trueFe.validateRevenueTrueClose(withShares(r, { ...a, ghost_bucket: 0 }))).toThrow();
    expect(() => trueFe.validateRevenueTrueClose(withShares(r, [0.4, 0.3, 0.2, 0.1, 0]))).toThrow();
  });
});
