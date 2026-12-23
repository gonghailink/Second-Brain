import { describe, expect, it } from "vitest";
import { planIncomeAllocationAcceptance } from "../../src/lib/income-allocation-acceptance-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-income-allocation-acceptance.js";
describe("income allocation candidate shares exposure (price=null)", () => {
  it("backend exposes candidate_shares exact order/values beside candidate flag", () => {
    const r = planIncomeAllocationAcceptance() as any;
    expect(Object.keys(r.candidate_shares)).toEqual(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"]);
    expect(r.candidate_shares).toEqual({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 });
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const r = planIncomeAllocationAcceptance() as any;
    expect(client.renderIncomeAllocationAcceptance(r)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%");
    expect(() => client.validateIncomeAllocationAcceptance({ ...r, candidate_shares: undefined })).toThrow();
    expect(() => client.validateIncomeAllocationAcceptance({ ...r, candidate_shares: { ...r.candidate_shares, cashout: 5 } })).toThrow();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(() => client.validateIncomeAllocationAcceptance({ ...r, candidate_shares: reordered })).toThrow();
    expect(() => client.validateIncomeAllocationAcceptance({ ...r, candidate_shares: [40,30,20,10,0] })).toThrow();
  });
});
