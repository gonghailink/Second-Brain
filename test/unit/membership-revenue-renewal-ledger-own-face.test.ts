import { describe, expect, it } from "vitest";
import {
  evaluateRevenueRenewalLedger,
} from "../../src/lib/revenue-renewal-ledger-core";

const good = {
  annual_subscribers: 10,
  renewers: 7,
  refund_cycle2: { subscribers: 1, at_month: 18 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
const BAD = "bad_revenue_renewal_ledger_input";

describe("revenue renewal ledger own face", () => {
  it("inherited counts/refund never impersonate declared cash", () => {
    // Whole input inherited: nothing declared, named refusal.
    expect(() => evaluateRevenueRenewalLedger(
      Object.create(good),
    )).toThrow(BAD);
    // Inherited refund alone: absent, so no refund is booked.
    const { refund_cycle2: _drop, ...rest } = good;
    const r = evaluateRevenueRenewalLedger(
      Object.assign(Object.create({ refund_cycle2: good.refund_cycle2 }), rest),
    );
    expect(r.totals.refunded_units).toBe(0);
    expect(r.totals.cash_units).toBe(170);
    // Nested refund fields inherited: unverifiable, refusal.
    expect(() => evaluateRevenueRenewalLedger({
      ...good, refund_cycle2: Object.create(good.refund_cycle2),
    })).toThrow(BAD);
    // Inherited stray sellable/price ignored, still price=null.
    const stray = evaluateRevenueRenewalLedger(
      Object.assign(Object.create({ sellable: 1, price: 20 }), good),
    );
    expect(stray.price).toBeNull();
    expect(stray.purchasable).toBe(false);
    expect(stray.accepted).toBe(true);
  });

  it("ghost/non-enumerable/symbol keys and throwing getters refuse by name", () => {
    expect(() => evaluateRevenueRenewalLedger(
      { ...good, sellable: 1 } as never,
    )).toThrow(BAD);
    const hidden = { ...good };
    Object.defineProperty(hidden, "price", { value: 20, enumerable: false });
    expect(() => evaluateRevenueRenewalLedger(hidden as never)).toThrow(BAD);
    expect(() => evaluateRevenueRenewalLedger(
      { ...good, [Symbol("x")]: 1 } as never,
    )).toThrow(BAD);
    expect(() => evaluateRevenueRenewalLedger(null as never)).toThrow(BAD);
    expect(() => evaluateRevenueRenewalLedger([] as never)).toThrow(BAD);
    const throwing = { ...good };
    Object.defineProperty(throwing, "renewers", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateRevenueRenewalLedger(throwing)).toThrow(BAD);
  });

  it("flipping getters read once; unbounded counts refuse, clean shape books", () => {
    let reads = 0;
    const flipping = { ...good };
    Object.defineProperty(flipping, "renewers", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? 7 : 10; },
    });
    const r = evaluateRevenueRenewalLedger(flipping);
    expect(reads).toBe(1);
    expect(r.totals.cash_units).toBe(170);
    expect(r.totals.churned_subscribers).toBe(3);
    // 1e308 is an integer but books Infinity cash unbounded.
    expect(() => evaluateRevenueRenewalLedger({
      ...good, annual_subscribers: 1e308, renewers: 0,
      refund_cycle2: undefined,
    })).toThrow(BAD);
    expect(() => evaluateRevenueRenewalLedger({
      ...good, annual_subscribers: 100_000_001, renewers: 0,
      refund_cycle2: undefined,
    })).toThrow(BAD);
    const clean = evaluateRevenueRenewalLedger(good);
    expect(clean.accepted).toBe(true);
    expect(clean.totals).toMatchObject({
      cash_units: 170, recognized_units: 165, refunded_units: 5,
    });
    expect(clean.price).toBeNull();
  });
});
