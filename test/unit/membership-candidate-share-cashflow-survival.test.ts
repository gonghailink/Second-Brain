import { describe, expect, it } from "vitest";
import { planCashflowSurvival, evaluateCashflowSurvival } from "../../src/lib/cashflow-survival-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-cashflow-survival.js";

const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };

describe("candidate shares on cashflow-survival face (price=null)", () => {
  it("plan+evaluate expose candidate_shares body + candidate flag", () => {
    const p = planCashflowSurvival() as any;
    expect(p.candidate_shares).toEqual(SHARES);
    expect(Object.keys(p.candidate_shares)).toEqual(Object.keys(SHARES));
    expect(p.shares_are_candidate_not_final).toBe(true);
    expect(p.price).toBeNull();
    const e = evaluateCashflowSurvival({
      cash_units: 2000, deferred_liability_units: 500,
      monthly_recognised_units: 120, monthly_burn_units: 100,
    }) as any;
    expect(e.candidate_shares).toEqual(SHARES);
    expect(e.shares_are_candidate_not_final).toBe(true);
    expect(e.survival_line_met).toBe(true);
  });

  it("frontend pins exact shares fail-closed and renders candidate line", () => {
    const p = planCashflowSurvival() as any;
    expect(client.renderCashflowSurvival(p)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)");
    const { candidate_shares, ...missing } = p;
    expect(() => client.validateCashflowSurvival(missing)).toThrow();
    expect(() => client.validateCashflowSurvival({ ...p, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
    expect(() => client.validateCashflowSurvival({ ...p, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(() => client.validateCashflowSurvival({ ...p, candidate_shares: reordered })).toThrow();
    expect(() => client.validateCashflowSurvival({ ...p, shares_are_candidate_not_final: false })).toThrow();
  });
});
