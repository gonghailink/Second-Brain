import { describe, expect, it } from "vitest";
import { aggregatePrepaidCashflow, evaluatePrepaidCashflow, planPrepaidCashflow } from "../../src/lib/prepaid-cashflow-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-prepaid-cashflow.js";
const KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
describe("candidate shares on prepaid future-money cashflow", () => {
  it("plan + evaluate + aggregate expose candidate_shares exact order/values + candidate flag", () => {
    for (const r of [
      planPrepaidCashflow(),
      evaluatePrepaidCashflow({ period: "annual", months_elapsed: 6 }),
      aggregatePrepaidCashflow({ annual: 100 }),
    ] as any[]) {
      expect(Object.keys(r.candidate_shares)).toEqual(KEYS);
      expect(r.candidate_shares).toEqual(SHARES);
      expect(r.shares_are_candidate_not_final).toBe(true);
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
    }
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const p: any = planPrepaidCashflow();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(fe.validatePrepaidCashflow(p)).toBe(p);
    expect(() => fe.validatePrepaidCashflow({ ...p, candidate_shares: undefined })).toThrow();
    expect(() => fe.validatePrepaidCashflow({ ...p, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
    expect(() => fe.validatePrepaidCashflow({ ...p, candidate_shares: reordered })).toThrow();
    expect(() => fe.validatePrepaidCashflow({ ...p, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
    expect(() => fe.validatePrepaidCashflow({ ...p, shares_are_candidate_not_final: false })).toThrow();
    expect(fe.renderPrepaidCashflow(p)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)");
  });
});
