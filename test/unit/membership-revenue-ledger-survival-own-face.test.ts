import { describe, expect, it } from "vitest";
import { evaluateRevenueLedgerAcceptance } from "../../src/lib/revenue-ledger-acceptance-core";
import { evaluateSurvivalCashflowAudit } from "../../src/lib/survival-cashflow-audit-core";
import { evaluateRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { evaluateRevenueTrueClose } from "../../src/lib/revenue-true-close-core";

const shopRow = {
  source: "shop" as const, cash_units: 4, recognized_units: 4,
  deferred_units: 0, refunded_units: 0,
};
const goodLedger = () => ({
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ ...shopRow }],
});

describe("revenue ledger + survival audit own face", () => {
  it("inherited book does not impersonate; inherited stray sellable/price ignored, price null", () => {
    const inherited = Object.create({
      counts: { annual: 100 }, monthly_burn_units: 1, addon_rows: [],
    });
    expect(() => evaluateRevenueLedgerAcceptance(inherited))
      .toThrow("bad_revenue_ledger_acceptance_input");
    expect(() => evaluateRevenueLedgerAcceptance(Object.assign(
      Object.create({ monthly_burn_units: 1, addon_rows: [] }),
      { counts: { annual: 10 } },
    ))).toThrow("bad_revenue_ledger_acceptance_input");
    // Inherited period count is absent, not booked: only the
    // own monthly subscribers enter the ledger.
    const counts = Object.assign(Object.create({ annual: 100 }), { monthly: 5 });
    const r = evaluateRevenueLedgerAcceptance({
      counts, monthly_burn_units: 1, addon_rows: [{ ...shopRow }],
    });
    expect(r.subscribers).toBe(5);
    expect(r.accepted).toBe(true);
    const stray = Object.assign(
      Object.create({ sellable: 1, price: 20 }), goodLedger());
    const s = evaluateRevenueLedgerAcceptance(stray);
    expect(s.accepted).toBe(true);
    expect(s.price).toBeNull();
    expect(s.purchasable).toBe(false);

    expect(() => evaluateSurvivalCashflowAudit(Object.create({
      counts: { annual: 100 }, monthly_burn_units: 1,
    }))).toThrow("bad_survival_cashflow_audit_input");
    const surv = evaluateSurvivalCashflowAudit(Object.assign(
      Object.create({ sellable: 1, price: 20 }),
      { counts: { annual: 100 }, monthly_burn_units: 10 },
    ));
    expect(surv.audit_pass).toBe(true);
    expect(surv.price).toBeNull();
  });

  it("ghost/hidden/symbol/null/array/throwing getter named-rejected on both faces", () => {
    const badLedger = "bad_revenue_ledger_acceptance_input";
    expect(() => evaluateRevenueLedgerAcceptance(
      { ...goodLedger(), sellable: 1 } as never)).toThrow(badLedger);
    const hidden = goodLedger();
    Object.defineProperty(hidden, "monthly_burn_units",
      { value: 1, enumerable: false });
    expect(() => evaluateRevenueLedgerAcceptance(hidden)).toThrow(badLedger);
    expect(() => evaluateRevenueLedgerAcceptance(
      { ...goodLedger(), [Symbol("x")]: 1 } as never)).toThrow(badLedger);
    expect(() => evaluateRevenueLedgerAcceptance(null as never)).toThrow(badLedger);
    expect(() => evaluateRevenueLedgerAcceptance([] as never)).toThrow(badLedger);
    expect(() => evaluateRevenueLedgerAcceptance({
      counts: { annual: 1, sellable: 1 } as never,
      monthly_burn_units: 1, addon_rows: [],
    })).toThrow(badLedger);
    expect(() => evaluateRevenueLedgerAcceptance({
      counts: { annual: 1 }, monthly_burn_units: 1,
      addon_rows: [{ ...shopRow, price: 20 } as never],
    })).toThrow(badLedger);
    const ghostRows = [{ ...shopRow }] as unknown[] & { sellable?: number };
    ghostRows.sellable = 1;
    expect(() => evaluateRevenueLedgerAcceptance({
      counts: { annual: 1 }, monthly_burn_units: 1,
      addon_rows: ghostRows as never,
    })).toThrow(badLedger);
    const holeRows = new Array(1);
    expect(() => evaluateRevenueLedgerAcceptance({
      counts: { annual: 1 }, monthly_burn_units: 1,
      addon_rows: holeRows as never,
    })).toThrow(badLedger);
    const throwing = goodLedger();
    Object.defineProperty(throwing, "counts", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateRevenueLedgerAcceptance(throwing)).toThrow(badLedger);

    const badSurv = "bad_survival_cashflow_audit_input";
    expect(() => evaluateSurvivalCashflowAudit(
      { counts: { annual: 1 }, monthly_burn_units: 1, sellable: 1 } as never,
    )).toThrow(badSurv);
    expect(() => evaluateSurvivalCashflowAudit(null as never)).toThrow(badSurv);
    const throwingSurv = { monthly_burn_units: 1 } as Record<string, unknown>;
    Object.defineProperty(throwingSurv, "counts", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateSurvivalCashflowAudit(throwingSurv as never))
      .toThrow(badSurv);
  });

  it("flipping counts/source/burn getters read exactly once across faces", () => {
    // Annual count flips after first read: prepaid aggregate and
    // survival audit must judge the same snapshot mix.
    let annualReads = 0;
    const counts: Record<string, unknown> = { monthly: 5 };
    Object.defineProperty(counts, "annual", {
      enumerable: true,
      get() { annualReads++; return annualReads === 1 ? 10 : 1000; },
    });
    // Addon source flips shop -> advanced after first read: the
    // source check and the revenue audit judge one snapshot.
    let sourceReads = 0;
    const row: Record<string, unknown> = {
      cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0,
    };
    Object.defineProperty(row, "source", {
      enumerable: true,
      get() { sourceReads++; return sourceReads === 1 ? "shop" : "advanced"; },
    });
    const r = evaluateRevenueLedgerAcceptance({
      counts: counts as never, monthly_burn_units: 1,
      addon_rows: [row] as never,
    });
    expect(annualReads).toBe(1);
    expect(sourceReads).toBe(1);
    expect(r.subscribers).toBe(15);
    expect(r.addon_cash_units).toBe(4);
    expect(r.accepted).toBe(true);

    let burnReads = 0;
    const survInput: Record<string, unknown> = { counts: { annual: 100 } };
    Object.defineProperty(survInput, "monthly_burn_units", {
      enumerable: true,
      get() { burnReads++; return burnReads === 1 ? 10 : 100000; },
    });
    const surv = evaluateSurvivalCashflowAudit(survInput as never);
    expect(burnReads).toBe(1);
    expect(surv.survival_line_met).toBe(true);
  });

  it("clean producer shapes and superset callers still accepted, sellable stays 0", () => {
    const r = evaluateRevenueLedgerAcceptance(goodLedger());
    expect(r.accepted).toBe(true);
    expect(r.failed_checks).toEqual([]);
    expect(r.price).toBeNull();
    // Final / true-close inputs carry extra fields; their
    // callers now pass the exact ledger subset.
    expect(evaluateRevenueFinalAcceptance({
      ...goodLedger(),
      allocation_shares: {
        running_costs: 40, development_token: 30, survival_reserve: 20,
        owner_living_small_share: 10, cashout: 0,
      },
    }).accepted).toBe(true);
    expect(evaluateRevenueTrueClose({
      ...goodLedger(),
      agent_channel_share_of_recognized: 0.4,
      platform_share_of_agent_pct: 65,
    }).accepted).toBe(true);
  });
});
