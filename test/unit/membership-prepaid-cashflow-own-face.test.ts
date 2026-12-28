import { describe, expect, it } from "vitest";
import { aggregatePrepaidCashflow, evaluatePrepaidCashflow } from "../../src/lib/prepaid-cashflow-core";

const BAD = "bad_prepaid_cashflow_input";

describe("prepaid cashflow own face (sellable=0, price=null)", () => {
  it("inherited counts/fields never impersonate subscribers or a period; inherited stray ignored", () => {
    // Inherited annual count is absent, not 10 subscribers.
    expect(() => aggregatePrepaidCashflow(Object.create({ annual: 10 }))).toThrow(BAD);
    const mixed = aggregatePrepaidCashflow(
      Object.assign(Object.create({ annual: 999, sellable: 1, price: 5 }), { monthly: 2 }) as never,
    ) as any;
    expect(mixed.subscribers).toBe(2);
    expect(mixed.cash_collected_units).toBe(2);
    expect(mixed.price).toBeNull();
    expect(mixed.purchasable).toBe(false);
    // Inherited period/elapsed are absent, not a declared term.
    expect(() => evaluatePrepaidCashflow(Object.create({ period: "annual", months_elapsed: 6 }))).toThrow(BAD);
    const ev = evaluatePrepaidCashflow(
      Object.assign(Object.create({ sellable: 1, price: 5 }), { period: "annual", months_elapsed: 6 }) as never,
    ) as any;
    expect(ev.deferred_liability_units).toBe(5);
    expect(ev.price).toBeNull();
  });

  it("ghost / hidden / symbol / null / array keys throw the named error", () => {
    expect(() => aggregatePrepaidCashflow({ monthly: 1, sellable: 1 } as never)).toThrow(BAD);
    expect(() => aggregatePrepaidCashflow({ monthly: 1, price: 5 } as never)).toThrow(BAD);
    const hidden = { monthly: 1 };
    Object.defineProperty(hidden, "annual", { value: 10, enumerable: false });
    expect(() => aggregatePrepaidCashflow(hidden as never)).toThrow(BAD);
    expect(() => aggregatePrepaidCashflow({ monthly: 1, [Symbol("x")]: 1 } as never)).toThrow(BAD);
    expect(() => aggregatePrepaidCashflow(null as never)).toThrow(BAD);
    expect(() => aggregatePrepaidCashflow([1, 2] as never)).toThrow(BAD);
    expect(() => evaluatePrepaidCashflow({ period: "annual", months_elapsed: 6, sellable: 1 } as never)).toThrow(BAD);
    const hiddenEv = { period: "annual", months_elapsed: 6 };
    Object.defineProperty(hiddenEv, "price", { value: 5, enumerable: false });
    expect(() => evaluatePrepaidCashflow(hiddenEv as never)).toThrow(BAD);
  });

  it("throwing getter named; flipping count/elapsed getter read exactly once", () => {
    const boom = {};
    Object.defineProperty(boom, "annual", { enumerable: true, get() { throw new Error("boom"); } });
    expect(() => aggregatePrepaidCashflow(boom as never)).toThrow(BAD);

    let reads = 0;
    const flip = {};
    Object.defineProperty(flip, "annual", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? 10 : 999; },
    });
    const r = aggregatePrepaidCashflow(flip as never) as any;
    expect(reads).toBe(1);
    expect(r.subscribers).toBe(10);
    expect(r.cash_collected_units).toBe(100);

    let evReads = 0;
    const flipEv: Record<string, unknown> = { period: "annual" };
    Object.defineProperty(flipEv, "months_elapsed", {
      enumerable: true,
      get() { evReads += 1; return evReads === 1 ? 6 : 0; },
    });
    const ev = evaluatePrepaidCashflow(flipEv as never) as any;
    expect(evReads).toBe(1);
    expect(ev.deferred_liability_units).toBe(5);
  });

  it("unbounded counts rejected; producer-scale mix still books", () => {
    expect(() => aggregatePrepaidCashflow({ annual: 1e308 } as never)).toThrow(BAD);
    expect(() => aggregatePrepaidCashflow({ annual: 100_000_001 } as never)).toThrow(BAD);
    const r = aggregatePrepaidCashflow({ monthly: 10, quarterly: 0, semiannual: 0, annual: 10 }) as any;
    expect(r.subscribers).toBe(20);
    expect(r.cash_collected_units).toBe(110);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
});
