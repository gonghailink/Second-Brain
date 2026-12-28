import { describe, expect, it } from "vitest";
import {
  evaluateAllocationShares,
  evaluateRevenueFuel,
} from "../../src/lib/revenue-fuel-core";

const goodFuel = {
  recognised_units: 100, deferred_liability_units: 30,
  running_cost_units: 25, development_units: 20,
  survival_reserve_units: 15, owner_living_units: 10,
  cashout_units: 0,
};
const goodShares = {
  running_costs: 40, development_token: 30, survival_reserve: 20,
  owner_living_small_share: 10, cashout: 0,
};

describe("revenue fuel own face (sellable=0)", () => {
  it("inherited fuel units do not impersonate a declared allocation", () => {
    expect(() => evaluateRevenueFuel(
      Object.create(goodFuel) as never)).toThrow("bad_revenue_fuel_input");
    const partial = Object.assign(
      Object.create({ owner_living_units: 10, cashout_units: 0 }),
      { recognised_units: 100, deferred_liability_units: 30,
        running_cost_units: 25, development_units: 20,
        survival_reserve_units: 15 });
    expect(() => evaluateRevenueFuel(partial as never))
      .toThrow("bad_revenue_fuel_input");
    // Inherited stray sellable/price are ignored, never echoed.
    const stray = Object.assign(
      Object.create({ sellable: 1, price: 999 }), goodFuel);
    const r = evaluateRevenueFuel(stray) as any;
    expect(r.verdict).toBe("pass");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost / hidden / symbol fuel keys and throwing getters throw named", () => {
    expect(() => evaluateRevenueFuel(
      { ...goodFuel, sellable: 1 } as never))
      .toThrow("bad_revenue_fuel_input");
    const hidden = { ...goodFuel };
    Object.defineProperty(hidden, "price",
      { value: 999, enumerable: false });
    expect(() => evaluateRevenueFuel(hidden as never))
      .toThrow("bad_revenue_fuel_input");
    expect(() => evaluateRevenueFuel(
      { ...goodFuel, [Symbol("sellable")]: 1 } as never))
      .toThrow("bad_revenue_fuel_input");
    expect(() => evaluateRevenueFuel(null as never))
      .toThrow("bad_revenue_fuel_input");
    expect(() => evaluateRevenueFuel([] as never))
      .toThrow("bad_revenue_fuel_input");
    const throwing = { ...goodFuel };
    Object.defineProperty(throwing, "owner_living_units", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateRevenueFuel(throwing))
      .toThrow("bad_revenue_fuel_input");
  });

  it("flipping fuel getter is read once; unbounded units rejected", () => {
    let reads = 0;
    const flipping = { ...goodFuel };
    Object.defineProperty(flipping, "owner_living_units", {
      enumerable: true,
      get() { reads++; return reads === 1 ? 10 : 90; },
    });
    const r = evaluateRevenueFuel(flipping) as any;
    expect(reads).toBe(1);
    expect(r.verdict).toBe("pass");
    expect(r.allocated_units).toBe(100);
    for (const v of [1e308, 1_000_000_000_001]) {
      expect(() => evaluateRevenueFuel(
        { ...goodFuel, recognised_units: v }))
        .toThrow("bad_revenue_fuel_input");
    }
    // Producer-scale pool (four capped sources) still passes.
    const big = evaluateRevenueFuel({
      recognised_units: 4_000_000_000,
      deferred_liability_units: 1_200_000_000,
      running_cost_units: 1_000_000_000,
      development_units: 800_000_000,
      survival_reserve_units: 600_000_000,
      owner_living_units: 400_000_000, cashout_units: 0,
    }) as any;
    expect(big.verdict).toBe("pass");
    expect(Number.isFinite(big.allocated_units)).toBe(true);
  });

  it("inherited / hidden shares fail by name, never impersonate", () => {
    const inherited = evaluateAllocationShares(
      Object.create(goodShares) as never) as any;
    expect(inherited.accepted).toBe(false);
    expect(inherited.failed_checks).toContain("shares_exact_key_order");
    expect(inherited.shares_sum).toBe(0);
    expect(inherited.candidate_exact).toBe(false);
    expect(inherited.price).toBeNull();
    const hidden = { ...goodShares };
    Object.defineProperty(hidden, "cashout",
      { value: 0, enumerable: false });
    const r = evaluateAllocationShares(hidden) as any;
    expect(r.accepted).toBe(false);
    expect(r.failed_checks).toContain("shares_exact_key_order");
    // Ghost enumerable shares keep the fail-by-name contract.
    const ghost = evaluateAllocationShares(
      { ...goodShares, sellable: 1 } as never) as any;
    expect(ghost.accepted).toBe(false);
    expect(ghost.failed_checks).toContain("shares_exact_key_order");
    const hiddenGhost = { ...goodShares };
    Object.defineProperty(hiddenGhost, "sellable",
      { value: 1, enumerable: false });
    const hg = evaluateAllocationShares(hiddenGhost as never) as any;
    expect(hg.accepted).toBe(false);
    expect(hg.checks.shares_exact_key_order).toBe(false);
    const symbolGhost = evaluateAllocationShares(
      { ...goodShares, [Symbol("price")]: 999 } as never) as any;
    expect(symbolGhost.accepted).toBe(false);
    expect(symbolGhost.checks.shares_exact_key_order).toBe(false);
  });

  it("share getters read once; throwing / over-100 shares throw named", () => {
    let reads = 0;
    const flipping = { ...goodShares };
    Object.defineProperty(flipping, "owner_living_small_share", {
      enumerable: true,
      get() { reads++; return reads === 1 ? 10 : 90; },
    });
    const r = evaluateAllocationShares(flipping) as any;
    expect(reads).toBe(1);
    expect(r.accepted).toBe(true);
    expect(r.shares_sum).toBe(100);
    expect(r.candidate_exact).toBe(true);
    const throwing = { ...goodShares };
    Object.defineProperty(throwing, "cashout", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateAllocationShares(throwing))
      .toThrow("bad_revenue_fuel_input");
    for (const v of [101, 1e308]) {
      expect(() => evaluateAllocationShares(
        { ...goodShares, running_costs: v }))
        .toThrow("bad_revenue_fuel_input");
    }
    expect(() => evaluateAllocationShares(
      { running_costs: 40 } as never))
      .toThrow("bad_revenue_fuel_input");
    const clean = evaluateAllocationShares(goodShares) as any;
    expect(clean.accepted).toBe(true);
    expect(clean.candidate_exact).toBe(true);
    expect(clean.price).toBeNull();
    expect(clean.purchasable).toBe(false);
  });
});
