import { describe, expect, it } from "vitest";
import { evaluateRevenueLedgerAcceptance, planRevenueLedgerAcceptance } from "../../src/lib/revenue-ledger-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-ledger-acceptance.js";
const KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
const good = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
};
describe("candidate shares on revenue ledger acceptance", () => {
  it("plan + evaluate expose candidate_shares exact order/values + candidate flag", () => {
    for (const r of [planRevenueLedgerAcceptance(), evaluateRevenueLedgerAcceptance(good)] as any[]) {
      expect(Object.keys(r.candidate_shares)).toEqual(KEYS);
      expect(r.candidate_shares).toEqual(SHARES);
      expect(r.shares_are_candidate_not_final).toBe(true);
      expect(r.price).toBeNull();
    }
    expect(evaluateRevenueLedgerAcceptance(good).accepted).toBe(true);
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const p: any = planRevenueLedgerAcceptance();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(fe.validateRevenueLedgerAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, candidate_shares: undefined })).toThrow();
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, candidate_shares: reordered })).toThrow();
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, shares_are_candidate_not_final: false })).toThrow();
    expect(fe.renderRevenueLedgerAcceptance(p)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)");
  });
});
