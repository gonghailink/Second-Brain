import { describe, expect, it } from "vitest";
import { planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
// @ts-ignore frontend CJS
import sameFe from "../../public/js/membership-revenue-same-ledger.js";
// @ts-ignore frontend CJS
import renewalFe from "../../public/js/membership-revenue-renewal-ledger.js";

describe("ledger actual shares", () => {
  it("same+renewal expose actual bucket shares + candidate-not-final, frontend pins/renders", () => {
    const cases = [
      [planRevenueSameLedger() as any, sameFe, "validateRevenueSameLedger", "renderRevenueSameLedger"],
      [planRevenueRenewalLedger() as any, renewalFe, "validateRevenueRenewalLedger", "renderRevenueRenewalLedger"],
    ] as const;
    for (const [p, fe, v, r] of cases) {
      const d = p.derived_allocation;
      expect(p.price).toBeNull();
      expect(d.shares_are_candidate_not_final).toBe(true);
      expect(d.actual_shares_of_platform_net).toEqual({
        running_costs: 0.4, development_token: 0.3, survival_reserve: 0.2,
        owner_living_small_share: 0.1, cashout: 0,
      });
      expect((fe as any)[v](p)).toBe(p);
      expect((fe as any)[r](p)).toContain("实际占平台净运行40%·开发30%·生存储备20%·店主10%");
      expect((fe as any)[r](p)).toContain("候选份额非定版");
      const a = d.actual_shares_of_platform_net;
      expect(() => (fe as any)[v]({ ...p, derived_allocation: { ...d, actual_shares_of_platform_net: { ...a, running_costs: 0.9 } } })).toThrow();
      expect(() => (fe as any)[v]({ ...p, derived_allocation: { ...d, shares_are_candidate_not_final: false } })).toThrow();
      const { actual_shares_of_platform_net, ...rest } = d;
      expect(() => (fe as any)[v]({ ...p, derived_allocation: rest })).toThrow();
    }
  });
});
