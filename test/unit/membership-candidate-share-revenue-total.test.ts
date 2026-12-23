import { describe, expect, it } from "vitest";
import { evaluateRevenueTotalAcceptance, planRevenueTotalAcceptance } from "../../src/lib/revenue-total-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-total-acceptance.js";
const KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
const good = { recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5, agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0 };
describe("candidate shares on revenue total acceptance", () => {
  it("plan + evaluate expose candidate_shares exact order/values + candidate flag", () => {
    for (const r of [planRevenueTotalAcceptance(), evaluateRevenueTotalAcceptance(good)] as any[]) {
      expect(Object.keys(r.candidate_shares)).toEqual(KEYS);
      expect(r.candidate_shares).toEqual(SHARES);
      expect(r.shares_are_candidate_not_final).toBe(true);
      expect(r.price).toBeNull();
    }
    expect(evaluateRevenueTotalAcceptance(good).accepted).toBe(true);
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const p: any = planRevenueTotalAcceptance();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(fe.validateRevenueTotalAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, candidate_shares: undefined })).toThrow();
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, candidate_shares: reordered })).toThrow();
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, shares_are_candidate_not_final: false })).toThrow();
    expect(fe.renderRevenueTotalAcceptance(p)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)");
  });
});
