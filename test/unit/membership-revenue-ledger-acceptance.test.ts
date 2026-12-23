import { describe, expect, it } from "vitest";
import { evaluateRevenueLedgerAcceptance, planRevenueLedgerAcceptance } from "../../src/lib/revenue-ledger-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-ledger-acceptance.js";
import { readFileSync } from "node:fs";

describe("revenue ledger acceptance", () => {
  it("plan: end-to-end checks + pending reserved, price null", () => {
    const p = planRevenueLedgerAcceptance();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.checks).toContain("cash_identity");
    expect(p.checks).toContain("survival_audit_pass");
    expect(p.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(p.cost_exposed).toBe(false);
  });
  it("balanced end-to-end ledger accepted, survival separate", () => {
    const r = evaluateRevenueLedgerAcceptance({
      counts: { annual: 10, monthly: 5 },
      monthly_burn_units: 1,
      addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
    });
    expect(r.accepted).toBe(true);
    expect(r.failed_checks).toEqual([]);
    expect(r.totals.cash_units).toBeCloseTo(r.totals.recognized_units + r.totals.deferred_units + r.totals.refunded_units, 3);
    expect(r.addon_cash_units).toBe(4);
    expect(r.price).toBeNull();
  });
  it("imbalanced addon fails loudly, garbage throws", () => {
    const r = evaluateRevenueLedgerAcceptance({
      counts: { annual: 1 }, monthly_burn_units: 1,
      addon_rows: [{ source: "ads", cash_units: 9, recognized_units: 1, deferred_units: 0, refunded_units: 0 }],
    });
    expect(r.accepted).toBe(false);
    expect(r.failed_checks).toContain("cash_identity");
    expect(() => evaluateRevenueLedgerAcceptance({ counts: {}, monthly_burn_units: 1, addon_rows: [] })).toThrow();
    expect(() => evaluateRevenueLedgerAcceptance("x" as never)).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueLedgerAcceptance();
    expect(fe.validateRevenueLedgerAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueLedgerAcceptance({ ...p, pending: [] })).toThrow();
    expect(fe.renderRevenueLedgerAcceptance(p)).toContain("收入总账验收");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-ledger-acceptance-head"');
    expect(html).toContain("js/membership-revenue-ledger-acceptance.js");
  });
});
