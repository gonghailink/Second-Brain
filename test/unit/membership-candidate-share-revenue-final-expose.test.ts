import { describe, expect, it } from "vitest";
import { evaluateRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";

const base = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
};

describe("candidate shares exposed on revenue-final evaluate", () => {
  it("default shares echoed with exact key order + candidate flag", () => {
    const r = evaluateRevenueFinalAcceptance(base) as never as Record<string, unknown>;
    expect(r.allocation_shares_exact_key_order).toBe(true);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(JSON.stringify(r.allocation_shares)).toBe(
      JSON.stringify({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 }));
    expect(r.price).toBeNull();
  });
  it("reordered shares: echoed as-is, key order false, not accepted", () => {
    const r = evaluateRevenueFinalAcceptance({ ...base, allocation_shares: {
      cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40,
    } }) as never as Record<string, unknown> & { accepted: boolean; failed_checks: string[] };
    expect(r.allocation_shares_exact_key_order).toBe(false);
    expect(Object.keys(r.allocation_shares as object)[0]).toBe("cashout");
    expect(r.accepted).toBe(false);
    expect(r.failed_checks).toContain("allocation_shares_exact_key_order");
  });
  it("array shares: echo null, key order false, fail-closed not throw", () => {
    const r = evaluateRevenueFinalAcceptance({ ...base, allocation_shares: [40, 30, 20, 10, 0] as never }) as never as Record<string, unknown> & { accepted: boolean };
    expect(r.allocation_shares).toBeNull();
    expect(r.allocation_shares_exact_key_order).toBe(false);
    expect(r.accepted).toBe(false);
  });
});
