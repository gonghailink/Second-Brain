import { describe, expect, it } from "vitest";
import { evaluateRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
import { evaluateRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planRevenueFuel } from "../../src/lib/revenue-fuel-core";
const good = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
describe("candidate shares backend exact key order (price=null)", () => {
  it("true-close backend rejects reordered/ghost shares by allocation_buckets_pinned", () => {
    const a: any = planRevenueFuel().candidate_shares;
    expect(evaluateRevenueTrueClose({ ...good, allocation_shares: a }).accepted).toBe(true);
    for (const bad of [reversed(a), { ...a, ghost_bucket: 0 }]) {
      const r = evaluateRevenueTrueClose({ ...good, allocation_shares: bad });
      expect(r.accepted).toBe(false);
      expect(r.failed_checks).toContain("allocation_buckets_pinned");
      expect(r.price).toBeNull();
    }
  });
  it("final-acceptance backend rejects reordered/ghost shares by allocation_shares_reverified", () => {
    const a: any = planRevenueFuel().candidate_shares;
    // Final face takes its exact declared subset; the agent
    // fields belong to true-close, not this face.
    const { agent_channel_share_of_recognized: _a, platform_share_of_agent_pct: _p, ...finalGood } = good;
    expect(evaluateRevenueFinalAcceptance({ ...finalGood, allocation_shares: a }).accepted).toBe(true);
    for (const bad of [reversed(a), { ...a, ghost_bucket: 0 }]) {
      const r = evaluateRevenueFinalAcceptance({ ...finalGood, allocation_shares: bad });
      expect(r.accepted).toBe(false);
      expect(r.failed_checks).toContain("allocation_shares_reverified");
      expect(r.price).toBeNull();
    }
  });
});
