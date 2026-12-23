import { describe, expect, it } from "vitest";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-true-close.js";

// True-close frontend validates buckets against payload-supplied
// allocation_shares, so share drift (90/5/3/2) with buckets recomputed
// passes; derived-vs-totals reconciliation is also absent. Same/renewal
// faces already pin candidate 40/30/20/10 (81942b12); true-close must too.
function directize(p: any) {
  const d = { ...p.derived_allocation };
  const R = d.recognized_units;
  d.agent_channel_recognized_units = 0;
  d.platform_from_agent_units = 0;
  d.agent_share_units = 0;
  d.platform_net_units = R;
  d.running_cost_units = R * 0.4;
  d.development_units = R * 0.3;
  d.survival_reserve_units = R * 0.2;
  d.owner_living_units = R * 0.1;
  d.direct_only_no_agent_split = true;
  d.platform_share_of_agent_pct = null;
  return { ...p, derived_allocation: d };
}

describe("direct true-close buckets pinned to candidate shares and totals", () => {
  it("canonical and direct payloads pass, render candidate shares", () => {
    const p: any = planRevenueTrueClose();
    expect(() => fe.validateRevenueTrueClose(p)).not.toThrow();
    const direct = directize(p);
    expect(() => fe.validateRevenueTrueClose(direct)).not.toThrow();
    expect(fe.renderRevenueTrueClose(direct)).toContain("运行40%");
    expect(fe.renderRevenueTrueClose(direct)).toContain("无代理渠道时不分成");
  });
  it("share drift with buckets recomputed rejected (direct and agent)", () => {
    const direct = directize(planRevenueTrueClose() as any);
    const d = direct.derived_allocation, R = d.platform_net_units;
    const drift = { ...direct,
      allocation_shares: { running_costs: 90, development_token: 5, survival_reserve: 3, owner_living_small_share: 2, cashout: 0 },
      derived_allocation: { ...d, running_cost_units: R * 0.9, development_units: R * 0.05, survival_reserve_units: R * 0.03, owner_living_units: R * 0.02 } };
    expect(() => fe.validateRevenueTrueClose(drift)).toThrow();
    const p: any = planRevenueTrueClose();
    const pd = p.derived_allocation, P = pd.platform_net_units;
    const agentDrift = { ...p,
      allocation_shares: { running_costs: 10, development_token: 20, survival_reserve: 30, owner_living_small_share: 40, cashout: 0 },
      derived_allocation: { ...pd, running_cost_units: P * 0.1, development_units: P * 0.2, survival_reserve_units: P * 0.3, owner_living_units: P * 0.4 } };
    expect(() => fe.validateRevenueTrueClose(agentDrift)).toThrow();
  });
  it("derived recognized/deferred/refunded drifting from totals rejected", () => {
    const direct = directize(planRevenueTrueClose() as any);
    const d = direct.derived_allocation;
    const R = d.recognized_units + 10;
    const drift = { ...direct, derived_allocation: { ...d, recognized_units: R, platform_net_units: R,
      running_cost_units: R * 0.4, development_units: R * 0.3, survival_reserve_units: R * 0.2, owner_living_units: R * 0.1 } };
    expect(() => fe.validateRevenueTrueClose(drift)).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...direct, derived_allocation: { ...d, deferred_reserved_units: d.deferred_reserved_units + 5 } })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...direct, derived_allocation: { ...d, refunded_units: d.refunded_units + 1 } })).toThrow();
    const noTotals = { ...direct }; delete noTotals.totals;
    expect(() => fe.validateRevenueTrueClose(noTotals)).toThrow();
  });
});
