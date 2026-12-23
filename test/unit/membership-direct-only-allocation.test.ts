import { describe, expect, it } from "vitest";
import { evaluateRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
import { evaluateRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { evaluateRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";

// Direct-only early mother ship: no agent channel yet.
// agent share 0 must allocate in full to platform, honestly
// report no split (pct null), never throw / fake 100%.
describe("direct-only allocation (no agent channel)", () => {
  it("true close accepts agent share 0, platform net = recognised", () => {
    const r = evaluateRevenueTrueClose({
      counts: { annual: 10, monthly: 5 }, monthly_burn_units: 1,
      addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
      agent_channel_share_of_recognized: 0, platform_share_of_agent_pct: 65,
    });
    expect(r.accepted).toBe(true);
    expect(r.derived_allocation.agent_channel_recognized_units).toBe(0);
    expect(r.derived_allocation.agent_share_units).toBe(0);
    expect(r.derived_allocation.platform_net_units).toBe(r.derived_allocation.recognized_units);
    expect((r.derived_allocation as any).direct_only_no_agent_split).toBe(true);
    expect((r.derived_allocation as any).platform_share_of_agent_pct).toBeNull();
    expect(r.price).toBeNull();
  });
  it("same-ledger 12m accepts agent share 0", () => {
    const r = evaluateRevenueSameLedger({
      counts: { annual: 10 }, monthly_burn_units: 1,
      agent_channel_share_of_recognized: 0, platform_share_of_agent_pct: 65,
    });
    expect(r.accepted).toBe(true);
    expect(r.derived_allocation.platform_net_units).toBe(r.derived_allocation.recognized_units);
    expect((r.derived_allocation as any).direct_only_no_agent_split).toBe(true);
    expect((r.derived_allocation as any).platform_share_of_agent_pct).toBeNull();
  });
  it("renewal 24m accepts agent share 0 incl first12 face", () => {
    const r = evaluateRevenueRenewalLedger({
      annual_subscribers: 10, renewers: 7,
      agent_channel_share_of_recognized: 0, platform_share_of_agent_pct: 65,
    });
    expect(r.accepted).toBe(true);
    expect(r.derived_allocation.platform_net_units).toBe(r.derived_allocation.recognized_units);
    expect((r.derived_allocation as any).direct_only_no_agent_split).toBe(true);
    expect((r.derived_allocation as any).platform_share_of_agent_pct).toBeNull();
  });
  it("with agent channel flag false and pct real; negative share still throws", () => {
    const r = evaluateRevenueSameLedger({
      counts: { annual: 10 }, monthly_burn_units: 1,
      agent_channel_share_of_recognized: 0.4, platform_share_of_agent_pct: 65,
    });
    expect((r.derived_allocation as any).direct_only_no_agent_split).toBe(false);
    expect((r.derived_allocation as any).platform_share_of_agent_pct).toBe(65);
    expect(() => evaluateRevenueSameLedger({
      counts: { annual: 10 }, monthly_burn_units: 1,
      agent_channel_share_of_recognized: -0.1, platform_share_of_agent_pct: 65,
    })).toThrow();
  });
});
