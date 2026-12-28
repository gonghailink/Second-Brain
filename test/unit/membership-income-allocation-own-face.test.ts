import { describe, expect, it } from "vitest";
import { evaluateIncomeAllocation } from "../../src/lib/income-allocation-acceptance-core";
import { evaluateRevenueAllocationTotal } from "../../src/lib/revenue-allocation-total-core";
import { evaluateRevenueTotalAcceptance } from "../../src/lib/revenue-total-acceptance-core";

const good = {
  recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5,
  agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14,
  running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2,
  owner_living_units: 8.6, cashout_units: 0,
};

describe("income allocation own face", () => {
  it("inherited units do not impersonate an allocation; inherited stray sellable/price ignored", () => {
    // Whole input inherited: nobody declared this allocation.
    expect(() => evaluateIncomeAllocation(Object.create(good)))
      .toThrow("bad_income_allocation_input");
    // One inherited bucket among declared fields reads absent.
    const { owner_living_units: _drop, ...rest } = good;
    expect(() => evaluateIncomeAllocation(
      Object.assign(Object.create({ owner_living_units: 8.6 }), rest),
    )).toThrow("bad_income_allocation_input");
    // Inherited stray sellable/price never enter the snapshot.
    const stray = Object.assign(Object.create({ sellable: 1, price: 20 }), good);
    const r = evaluateIncomeAllocation(stray);
    expect(r.accepted).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost / hidden / symbol / null / array inputs throw the named error", () => {
    expect(() => evaluateIncomeAllocation({ ...good, sellable: 1 } as never))
      .toThrow("bad_income_allocation_input");
    const hidden = { ...good };
    Object.defineProperty(hidden, "price", { value: 20, enumerable: false });
    expect(() => evaluateIncomeAllocation(hidden as never))
      .toThrow("bad_income_allocation_input");
    const sym = { ...good, [Symbol("sellable")]: 1 };
    expect(() => evaluateIncomeAllocation(sym as never))
      .toThrow("bad_income_allocation_input");
    expect(() => evaluateIncomeAllocation(null as never))
      .toThrow("bad_income_allocation_input");
    expect(() => evaluateIncomeAllocation([good] as never))
      .toThrow("bad_income_allocation_input");
    const throwing = { ...good };
    Object.defineProperty(throwing, "recognized_units", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateIncomeAllocation(throwing))
      .toThrow("bad_income_allocation_input");
  });

  it("flipping getters are read once across allocation / total / six-face verdicts", () => {
    let cashoutReads = 0;
    const flipCashout = { ...good };
    Object.defineProperty(flipCashout, "cashout_units", {
      enumerable: true,
      get() { cashoutReads += 1; return cashoutReads === 1 ? 0 : 5; },
    });
    expect(evaluateRevenueAllocationTotal(flipCashout).accepted).toBe(true);
    expect(cashoutReads).toBe(1);

    let recognizedReads = 0;
    const flipRecognized = { ...good };
    Object.defineProperty(flipRecognized, "recognized_units", {
      enumerable: true,
      get() { recognizedReads += 1; return recognizedReads === 1 ? 100 : 100000; },
    });
    expect(evaluateRevenueTotalAcceptance(flipRecognized).accepted).toBe(true);
    expect(recognizedReads).toBe(1);
  });

  it("unbounded units rejected; producer-scale pool still passes", () => {
    expect(() => evaluateIncomeAllocation({ ...good, recognized_units: 1e308 }))
      .toThrow("bad_income_allocation_input");
    expect(() => evaluateIncomeAllocation({ ...good, deferred_reserved_units: 2e12 }))
      .toThrow("bad_income_allocation_input");
    const scaled = Object.fromEntries(
      Object.entries(good).map(([k, v]) => [k, v * 1e9]),
    ) as typeof good;
    const r = evaluateIncomeAllocation(scaled);
    expect(r.accepted).toBe(true);
    expect(Number.isFinite(r.platform_net_units)).toBe(true);
    expect(evaluateIncomeAllocation(good).accepted).toBe(true);
  });
});
