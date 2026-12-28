import { describe, expect, it } from "vitest";
import { evaluateRevenueTrueClose } from "../../src/lib/revenue-true-close-core";

const good = () => ({
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
});
const shares = () => ({
  running_costs: 40, development_token: 30, survival_reserve: 20,
  owner_living_small_share: 10, cashout: 0,
});
const BAD = "bad_revenue_true_close_input";

describe("revenue true close own face (sellable=0)", () => {
  it("inherited book does not impersonate; inherited shares/stray fall to candidate/price null", () => {
    // Whole input inherited: required fields absent.
    expect(() => evaluateRevenueTrueClose(Object.create(good()))).toThrow(BAD);
    // Inherited counts/agent absent even when the rest is declared.
    const { counts: _c, agent_channel_share_of_recognized: _a, ...rest } = good();
    const partial = Object.assign(Object.create(good()), rest);
    expect(() => evaluateRevenueTrueClose(partial)).toThrow(BAD);
    // Inherited allocation_shares absent -> candidate default, accepted.
    const inhShares = Object.assign(
      Object.create({ allocation_shares: { ...shares(), running_costs: 90 } }),
      good(),
    );
    expect(evaluateRevenueTrueClose(inhShares).accepted).toBe(true);
    // Inherited stray sellable/price ignored, price stays null.
    const stray = Object.assign(Object.create({ sellable: 1, price: 99 }), good());
    const r = evaluateRevenueTrueClose(stray);
    expect(r.accepted).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost/hidden/symbol/null/array/throwing getter named-rejected", () => {
    expect(() => evaluateRevenueTrueClose({ ...good(), sellable: 1 } as never)).toThrow(BAD);
    expect(() => evaluateRevenueTrueClose({ ...good(), price: 1 } as never)).toThrow(BAD);
    const hidden = good() as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(() => evaluateRevenueTrueClose(hidden as never)).toThrow(BAD);
    expect(() => evaluateRevenueTrueClose({ ...good(), [Symbol("g")]: 1 } as never)).toThrow(BAD);
    expect(() => evaluateRevenueTrueClose(null as never)).toThrow(BAD);
    expect(() => evaluateRevenueTrueClose([] as never)).toThrow(BAD);
    const throwing = good() as Record<string, unknown>;
    Object.defineProperty(throwing, "counts", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateRevenueTrueClose(throwing as never)).toThrow(BAD);
    // Ghost inside counts / addon row / addon array holes rejected too.
    expect(() => evaluateRevenueTrueClose({
      ...good(), counts: { annual: 10, monthly: 5, ghost: 1 },
    } as never)).toThrow(BAD);
    const holey = good();
    holey.addon_rows = new Array(1) as never;
    expect(() => evaluateRevenueTrueClose(holey)).toThrow(BAD);
  });

  it("flipping counts/addon/share/agent getters read once, one book every face", () => {
    let annualReads = 0;
    const counts = { monthly: 5 } as Record<string, unknown>;
    Object.defineProperty(counts, "annual", {
      enumerable: true,
      get() { annualReads++; return annualReads === 1 ? 10 : 10000; },
    });
    let cashReads = 0;
    const row = { source: "shop", recognized_units: 4, deferred_units: 0, refunded_units: 0 } as Record<string, unknown>;
    Object.defineProperty(row, "cash_units", {
      enumerable: true,
      get() { cashReads++; return cashReads === 1 ? 4 : 4000; },
    });
    let shareReads = 0;
    const sh = { development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 } as Record<string, unknown>;
    // running_costs must stay first for exact key order.
    const orderedShares: Record<string, unknown> = {};
    Object.defineProperty(orderedShares, "running_costs", {
      enumerable: true,
      get() { shareReads++; return shareReads === 1 ? 40 : 90; },
    });
    Object.assign(orderedShares, sh);
    let agentReads = 0;
    const input = {
      counts, monthly_burn_units: 1, addon_rows: [row],
      platform_share_of_agent_pct: 65, allocation_shares: orderedShares,
    } as Record<string, unknown>;
    Object.defineProperty(input, "agent_channel_share_of_recognized", {
      enumerable: true,
      get() { agentReads++; return agentReads === 1 ? 0.4 : 0; },
    });
    const r = evaluateRevenueTrueClose(input as never);
    expect(r.accepted).toBe(true);
    expect(annualReads).toBe(1);
    expect(cashReads).toBe(1);
    expect(shareReads).toBe(1);
    expect(agentReads).toBe(1);
    expect(r.allocation_shares).toEqual(shares());
  });

  it("inherited/hidden/ghost shares fail bucket pin by name, ghost never echoed; >100 rejected; clean shape accepted", () => {
    const inherited = Object.assign(Object.create(shares()), {});
    const r1 = evaluateRevenueTrueClose({ ...good(), allocation_shares: inherited });
    expect(r1.accepted).toBe(false);
    expect(r1.failed_checks).toContain("allocation_buckets_pinned");
    expect(r1.price).toBeNull();

    const hidden = shares() as Record<string, unknown>;
    Object.defineProperty(hidden, "cashout", { value: 0, enumerable: false });
    const r2 = evaluateRevenueTrueClose({ ...good(), allocation_shares: hidden as never });
    expect(r2.accepted).toBe(false);
    expect(r2.failed_checks).toContain("allocation_buckets_pinned");

    const r3 = evaluateRevenueTrueClose({
      ...good(), allocation_shares: { ...shares(), ghost_bucket: 0 } as never,
    });
    expect(r3.accepted).toBe(false);
    expect(r3.failed_checks).toContain("allocation_buckets_pinned");
    expect(r3.allocation_shares).toEqual(shares());

    expect(() => evaluateRevenueTrueClose({
      ...good(), allocation_shares: { ...shares(), running_costs: 1e308 },
    })).toThrow(BAD);
    expect(evaluateRevenueTrueClose({ ...good(), allocation_shares: shares() }).accepted).toBe(true);
    expect(evaluateRevenueTrueClose(good()).accepted).toBe(true);
  });
});
