import { describe, expect, it } from "vitest";
import {
  evaluateRevenueSameLedger,
  planRevenueSameLedger,
} from "../../src/lib/revenue-same-ledger-core";

const CLEAN = {
  counts: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 },
  monthly_burn_units: 1,
  refund: { period: "annual" as const, subscribers: 2, at_month: 6 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
const BAD = "bad_revenue_same_ledger_input";

describe("revenue same ledger own face", () => {
  it("inherited book never impersonates; inherited stray falls to price=null", () => {
    // Whole input inherited: no own declared fields, named reject.
    expect(() => evaluateRevenueSameLedger(Object.create(CLEAN))).toThrow(BAD);
    // Inherited counts/refund absent: counts missing rejects,
    // inherited refund does not refund anybody.
    const noCounts: any = Object.create({ counts: CLEAN.counts });
    Object.assign(noCounts, { ...CLEAN, counts: undefined });
    delete noCounts.counts;
    expect(() => evaluateRevenueSameLedger(noCounts)).toThrow(BAD);
    const inheritedRefund: any = Object.create({ refund: CLEAN.refund });
    Object.assign(inheritedRefund, {
      counts: CLEAN.counts,
      monthly_burn_units: 1,
      agent_channel_share_of_recognized: 0.4,
      platform_share_of_agent_pct: 65,
    });
    const r = evaluateRevenueSameLedger(inheritedRefund);
    expect(r.totals.refunded_units).toBe(0);
    expect(r.accepted).toBe(true);
    // Inherited period count does not book subscribers.
    const inheritedCount: any = {
      ...CLEAN,
      counts: Object.assign(Object.create({ annual: 10 }), {
        semiannual: 4,
        quarterly: 6,
        monthly: 5,
      }),
      refund: undefined,
    };
    const q = evaluateRevenueSameLedger(inheritedCount);
    const direct = evaluateRevenueSameLedger({
      ...CLEAN,
      counts: { semiannual: 4, quarterly: 6, monthly: 5 },
      refund: undefined,
    });
    expect(q.totals).toEqual(direct.totals);
    // Inherited stray sellable/price ignored, still free face.
    const stray: any = Object.create({ sellable: 1, price: 999 });
    Object.assign(stray, CLEAN);
    const s = evaluateRevenueSameLedger(stray);
    expect(s.price).toBeNull();
    expect(s.purchasable).toBe(false);
    expect(s.accepted).toBe(true);
  });

  it("ghost/hidden/symbol/null/array/throwing getter all named-reject", () => {
    expect(() =>
      evaluateRevenueSameLedger({ ...CLEAN, sellable: 1 } as any),
    ).toThrow(BAD);
    expect(() =>
      evaluateRevenueSameLedger({
        ...CLEAN,
        counts: { ...CLEAN.counts, weekly: 3 },
      } as any),
    ).toThrow(BAD);
    expect(() =>
      evaluateRevenueSameLedger({
        ...CLEAN,
        refund: { ...CLEAN.refund, price: 9 },
      } as any),
    ).toThrow(BAD);
    const hidden: any = { ...CLEAN };
    Object.defineProperty(hidden, "monthly_burn_units", {
      value: 1,
      enumerable: false,
    });
    expect(() => evaluateRevenueSameLedger(hidden)).toThrow(BAD);
    const sym: any = { ...CLEAN, [Symbol("x")]: 1 };
    expect(() => evaluateRevenueSameLedger(sym)).toThrow(BAD);
    expect(() => evaluateRevenueSameLedger(null as any)).toThrow(BAD);
    expect(() => evaluateRevenueSameLedger([] as any)).toThrow(BAD);
    expect(() =>
      evaluateRevenueSameLedger({ ...CLEAN, counts: [10] } as any),
    ).toThrow(BAD);
    expect(() =>
      evaluateRevenueSameLedger({ ...CLEAN, refund: null } as any),
    ).toThrow(BAD);
    const throwing: any = { ...CLEAN };
    Object.defineProperty(throwing, "counts", {
      enumerable: true,
      get() {
        throw new Error("boom");
      },
    });
    expect(() => evaluateRevenueSameLedger(throwing)).toThrow(BAD);
    const throwingCount: any = {
      ...CLEAN,
      counts: { ...CLEAN.counts },
    };
    Object.defineProperty(throwingCount.counts, "annual", {
      enumerable: true,
      get() {
        throw new Error("boom");
      },
    });
    expect(() => evaluateRevenueSameLedger(throwingCount)).toThrow(BAD);
  });

  it("flipping count/refund/burn getters read once, same book judged", () => {
    let countReads = 0;
    const flippingCounts: any = { semiannual: 4, quarterly: 6, monthly: 5 };
    Object.defineProperty(flippingCounts, "annual", {
      enumerable: true,
      get() {
        countReads++;
        return countReads === 1 ? 10 : 10000;
      },
    });
    let refundReads = 0;
    const flippingRefund: any = { period: "annual", at_month: 6 };
    Object.defineProperty(flippingRefund, "subscribers", {
      enumerable: true,
      get() {
        refundReads++;
        return refundReads === 1 ? 2 : 9;
      },
    });
    let burnReads = 0;
    const input: any = {
      counts: flippingCounts,
      refund: flippingRefund,
      agent_channel_share_of_recognized: 0.4,
      platform_share_of_agent_pct: 65,
    };
    Object.defineProperty(input, "monthly_burn_units", {
      enumerable: true,
      get() {
        burnReads++;
        return burnReads === 1 ? 1 : 1e9;
      },
    });
    const r = evaluateRevenueSameLedger(input);
    expect(countReads).toBe(1);
    expect(refundReads).toBe(1);
    expect(burnReads).toBe(1);
    const clean = evaluateRevenueSameLedger(CLEAN);
    expect(r.totals).toEqual(clean.totals);
    expect(r.months).toEqual(clean.months);
    expect(r.accepted).toBe(true);
  });

  it("infinite/over-bound burn rejects; clean producer shape accepted", () => {
    expect(() =>
      evaluateRevenueSameLedger({ ...CLEAN, monthly_burn_units: Infinity }),
    ).toThrow(BAD);
    expect(() =>
      evaluateRevenueSameLedger({ ...CLEAN, monthly_burn_units: 1e13 }),
    ).toThrow(BAD);
    const r = evaluateRevenueSameLedger(CLEAN);
    expect(r.accepted).toBe(true);
    expect(r.failed_checks).toEqual([]);
    expect(r.price).toBeNull();
    const plan = planRevenueSameLedger();
    expect(plan.accepted).toBe(true);
    expect(plan.sellable).toBe(0);
    expect(plan.price).toBeNull();
  });
});
