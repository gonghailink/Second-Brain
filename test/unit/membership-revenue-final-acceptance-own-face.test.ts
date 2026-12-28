import { describe, expect, it } from "vitest";
import { evaluateRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";

const good = () => ({
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
});
const shares = () => ({
  running_costs: 40, development_token: 30, survival_reserve: 20,
  owner_living_small_share: 10, cashout: 0,
});
const BAD = "bad_revenue_final_acceptance_input";

describe("revenue final acceptance own face (sellable=0)", () => {
  it("inherited input fields do not impersonate; inherited stray sellable/price ignored, price null", () => {
    // Inherited counts/burn/addon were never declared by this caller.
    const inheritedBook = Object.create({ ...good(), sellable: 1, price: 20 });
    expect(() => evaluateRevenueFinalAcceptance(inheritedBook)).toThrow(BAD);
    // Inherited allocation_shares reads absent: candidate default applies.
    const inheritedShares = Object.create({
      allocation_shares: { running_costs: 5, development_token: 0, survival_reserve: 0, owner_living_small_share: 60, cashout: 35 },
      sellable: 1, price: 20,
    });
    Object.assign(inheritedShares, good());
    const r = evaluateRevenueFinalAcceptance(inheritedShares);
    expect(r.accepted).toBe(true);
    expect(r.allocation.cashout_units).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost/hidden/symbol/null/array input and throwing getter throw named", () => {
    expect(() => evaluateRevenueFinalAcceptance({ ...good(), sellable: 1 } as never)).toThrow(BAD);
    const hidden = good() as Record<string, unknown>;
    Object.defineProperty(hidden, "price", { value: 20, enumerable: false });
    expect(() => evaluateRevenueFinalAcceptance(hidden as never)).toThrow(BAD);
    expect(() => evaluateRevenueFinalAcceptance({ ...good(), [Symbol("price")]: 20 } as never)).toThrow(BAD);
    expect(() => evaluateRevenueFinalAcceptance(null as never)).toThrow(BAD);
    expect(() => evaluateRevenueFinalAcceptance([good()] as never)).toThrow(BAD);
    const throwing = good() as Record<string, unknown>;
    Object.defineProperty(throwing, "allocation_shares", {
      enumerable: true,
      get() { throw new Error("trap"); },
    });
    expect(() => evaluateRevenueFinalAcceptance(throwing as never)).toThrow(BAD);
    const throwingShare = shares() as Record<string, unknown>;
    Object.defineProperty(throwingShare, "cashout", {
      enumerable: true,
      get() { throw new Error("trap"); },
    });
    expect(() => evaluateRevenueFinalAcceptance({ ...good(), allocation_shares: throwingShare as never })).toThrow(BAD);
  });

  it("flipping share/counts getters read once: validation, allocation, reverify and echo judge one set", () => {
    let shareReads = 0;
    const flipping = shares() as Record<string, unknown>;
    Object.defineProperty(flipping, "running_costs", {
      enumerable: true,
      get() { shareReads++; return shareReads === 1 ? 40 : 5; },
    });
    let countsReads = 0;
    const input = good() as Record<string, unknown>;
    const realCounts = input.counts;
    Object.defineProperty(input, "counts", {
      enumerable: true,
      get() { countsReads++; return countsReads === 1 ? realCounts : { annual: 999 }; },
    });
    input.allocation_shares = flipping;
    const r = evaluateRevenueFinalAcceptance(input as never);
    expect(shareReads).toBe(1);
    expect(countsReads).toBe(1);
    expect(r.accepted).toBe(true);
    expect(r.allocation_shares).toEqual(shares());
    expect(r.price).toBeNull();
  });

  it("inherited/hidden share fields fail by name on candidate defaults, ghost never echoed, >100 rejected", () => {
    const inheritedFields = Object.create(shares());
    const r1 = evaluateRevenueFinalAcceptance({ ...good(), allocation_shares: inheritedFields });
    expect(r1.accepted).toBe(false);
    expect(r1.failed_checks).toContain("allocation_shares_exact_key_order");
    expect(r1.failed_checks).toContain("allocation_shares_reverified");
    expect(r1.allocation.cashout_units).toBe(0);
    expect(r1.allocation_shares).toEqual({});
    const hiddenShare = shares() as Record<string, unknown>;
    Object.defineProperty(hiddenShare, "cashout", { value: 35, enumerable: false });
    const r2 = evaluateRevenueFinalAcceptance({ ...good(), allocation_shares: hiddenShare as never });
    expect(r2.accepted).toBe(false);
    expect(r2.allocation.cashout_units).toBe(0);
    const ghost = evaluateRevenueFinalAcceptance({
      ...good(), allocation_shares: { ...shares(), sellable: 1 } as never,
    });
    expect(ghost.accepted).toBe(false);
    expect(ghost.allocation_shares).toEqual(shares());
    expect(ghost.price).toBeNull();
    expect(() => evaluateRevenueFinalAcceptance({
      ...good(),
      allocation_shares: { ...shares(), running_costs: 1e308 },
    })).toThrow(BAD);
    // Clean producer shape still accepted.
    expect(evaluateRevenueFinalAcceptance({ ...good(), allocation_shares: shares() }).accepted).toBe(true);
  });
});
