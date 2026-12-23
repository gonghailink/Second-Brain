import { describe, expect, it } from "vitest";
import { evaluateAllocationShares, planRevenueFuel } from "../../src/lib/revenue-fuel-core";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import feTrue from "../../public/js/membership-revenue-true-close.js";
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
describe("candidate share exact key order backend+true-close (price=null)", () => {
  it("evaluateAllocationShares rejects reordered/ghost/array by named check", () => {
    const a: any = planRevenueFuel().candidate_shares;
    expect(evaluateAllocationShares(a).accepted).toBe(true);
    expect(evaluateAllocationShares(a).price).toBeNull();
    for (const bad of [reversed(a), { ...a, ghost_bucket: 0 }, [40, 30, 20, 10, 0]]) {
      const r: any = evaluateAllocationShares(bad as any);
      expect(r.accepted).toBe(false);
      expect(r.failed_checks).toContain("shares_exact_key_order");
      expect(r.candidate_exact).toBe(false);
    }
  });
  it("true-close frontend rejects reordered/ghost/array allocation_shares", () => {
    const p: any = planRevenueTrueClose();
    expect(p.price).toBeNull();
    expect(() => feTrue.validateRevenueTrueClose(p)).not.toThrow();
    const a = p.allocation_shares;
    for (const bad of [reversed(a), { ...a, ghost_bucket: 0 }, [40, 30, 20, 10, 0]]) {
      expect(() => feTrue.validateRevenueTrueClose({ ...p, allocation_shares: bad })).toThrow();
    }
  });
});
