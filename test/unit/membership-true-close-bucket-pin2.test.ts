import { describe, expect, it } from "vitest";
import { evaluateRevenueTrueClose, planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-true-close.js";
const good = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
describe("true close bucket pin 2: backend candidate exact + frontend exact lists", () => {
  it("backend rejects candidate share drift even when buckets recomputed consistently", () => {
    const drift = evaluateRevenueTrueClose({ ...good, allocation_shares: { running_costs: 34, development_token: 33, survival_reserve: 23, owner_living_small_share: 10, cashout: 0 } });
    expect(drift.accepted).toBe(false);
    expect(drift.failed_checks).toContain("allocation_buckets_pinned");
    const swapped = evaluateRevenueTrueClose({ ...good, allocation_shares: { running_costs: 30, development_token: 40, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 } });
    expect(swapped.accepted).toBe(false);
    expect(evaluateRevenueTrueClose(good).accepted).toBe(true);
    expect(planRevenueTrueClose().accepted).toBe(true);
  });
  it("frontend pins checks order, face keys, pending, state exact", () => {
    const p = planRevenueTrueClose();
    expect(fe.validateRevenueTrueClose(p)).toBe(p);
    expect(() => fe.validateRevenueTrueClose({ ...p, checks: [...p.checks].reverse() })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, checks: [...p.checks, "filler"] })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, checks: p.checks.slice(1) })).toThrow();
    const renamed = { ...p.face_verdicts } as Record<string, boolean>;
    delete renamed.revenue_ledger_acceptance; renamed.filler_face = true;
    expect(() => fe.validateRevenueTrueClose({ ...p, face_verdicts: renamed })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, pending: ["final_price"] })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, pending: ["final_price", "payment_opening", "deployment", "extra"] })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, state: "live" })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, face_sample_basis: "fixed_sample" })).toThrow();
  });
});
