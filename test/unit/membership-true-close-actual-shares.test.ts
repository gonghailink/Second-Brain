import { describe, expect, it } from "vitest";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-true-close.js";

describe("true close actual shares", () => {
  it("backend exposes actual bucket shares + candidate-not-final, frontend pins/renders", () => {
    const p = planRevenueTrueClose() as any;
    const d = p.derived_allocation;
    expect(p.price).toBeNull();
    expect(d.shares_are_candidate_not_final).toBe(true);
    expect(d.actual_shares_of_platform_net).toEqual({
      running_costs: 0.4, development_token: 0.3, survival_reserve: 0.2,
      owner_living_small_share: 0.1, cashout: 0,
    });
    const a = d.actual_shares_of_platform_net;
    expect(Math.abs(a.running_costs - d.running_cost_units / d.platform_net_units)).toBeLessThan(1e-4);
    expect(fe.validateRevenueTrueClose(p)).toBe(p);
    expect(fe.renderRevenueTrueClose(p)).toContain("实际占平台净运行40%·开发30%·生存储备20%·店主10%");
    expect(fe.renderRevenueTrueClose(p)).toContain("候选份额非定版");
    // lying actual share / final claim / missing rejected
    expect(() => fe.validateRevenueTrueClose({ ...p, derived_allocation: { ...d, actual_shares_of_platform_net: { ...a, running_costs: 0.9 } } })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, derived_allocation: { ...d, shares_are_candidate_not_final: false } })).toThrow();
    const { actual_shares_of_platform_net, ...rest } = d;
    expect(() => fe.validateRevenueTrueClose({ ...p, derived_allocation: rest })).toThrow();
  });
});
