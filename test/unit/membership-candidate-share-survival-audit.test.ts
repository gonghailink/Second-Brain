import { describe, expect, it } from "vitest";
import { evaluateSurvivalCashflowAudit, planSurvivalCashflowAudit } from "../../src/lib/survival-cashflow-audit-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-survival-cashflow-audit.js";
const KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
describe("candidate shares on survival cashflow audit", () => {
  it("plan + evaluate expose candidate_shares exact order/values + candidate flag", () => {
    for (const r of [planSurvivalCashflowAudit(), evaluateSurvivalCashflowAudit({ counts: { annual: 100 }, monthly_burn_units: 10 })] as any[]) {
      expect(Object.keys(r.candidate_shares)).toEqual(KEYS);
      expect(r.candidate_shares).toEqual(SHARES);
      expect(r.shares_are_candidate_not_final).toBe(true);
      expect(r.price).toBeNull();
    }
    expect(evaluateSurvivalCashflowAudit({ counts: { annual: 100 }, monthly_burn_units: 10 }).audit_pass).toBe(true);
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const p: any = planSurvivalCashflowAudit();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(fe.validateSurvivalCashflowAudit(p)).toBe(p);
    expect(() => fe.validateSurvivalCashflowAudit({ ...p, candidate_shares: undefined })).toThrow();
    expect(() => fe.validateSurvivalCashflowAudit({ ...p, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
    expect(() => fe.validateSurvivalCashflowAudit({ ...p, candidate_shares: reordered })).toThrow();
    expect(() => fe.validateSurvivalCashflowAudit({ ...p, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
    expect(() => fe.validateSurvivalCashflowAudit({ ...p, shares_are_candidate_not_final: false })).toThrow();
    expect(fe.renderSurvivalCashflowAudit(p)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)");
  });
});
