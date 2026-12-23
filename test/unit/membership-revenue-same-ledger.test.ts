import { describe, expect, it } from "vitest";
import { evaluateRevenueSameLedger, planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-same-ledger.js";
import { readFileSync } from "node:fs";
const good = {
  counts: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 },
  monthly_burn_units: 1,
  refund: { period: "annual" as const, subscribers: 2, at_month: 6 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
describe("revenue same ledger monthly", () => {
  it("plan truly simulated 12 months on canonical sample, price null", () => {
    const p = planRevenueSameLedger();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.accepted).toBe(true); expect(p.sellable).toBe(0); expect(p.transactions).toBe(0);
    expect(p.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(p.months).toHaveLength(12);
    expect(p.months[11].deferred_end_units).toBe(0);
  });
  it("same book every month: cash = recognised + deferred + refunded, end recognised+refunded=cash", () => {
    const r = evaluateRevenueSameLedger(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    for (const m of r.months) {
      expect(Math.abs(r.totals.cash_units - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units))).toBeLessThan(0.001);
      expect(m.deferred_end_units).toBeGreaterThanOrEqual(0);
    }
    expect(Math.abs(r.totals.recognized_units + r.totals.refunded_units - r.totals.cash_units)).toBeLessThan(0.001);
    // 2 annual subs refund after 6 months: unearned = 2*(10 - 10/12*6) = 10
    expect(r.totals.refunded_units).toBe(10);
    expect(r.derived_allocation.recognized_units).toBe(r.totals.recognized_units);
    expect(r.derived_allocation.cashout_units).toBe(0);
  });
  it("drift fails loudly, garbage throws", () => {
    expect(evaluateRevenueSameLedger({ ...good, platform_share_of_agent_pct: 90 }).accepted).toBe(false);
    expect(() => evaluateRevenueSameLedger("x" as never)).toThrow();
    expect(() => evaluateRevenueSameLedger({ ...good, refund: { period: "annual" as const, subscribers: 99, at_month: 6 } })).toThrow();
    expect(() => evaluateRevenueSameLedger({ ...good, refund: { period: "monthly" as const, subscribers: 1, at_month: 6 } })).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueSameLedger();
    expect(fe.validateRevenueSameLedger(p)).toBe(p);
    expect(() => fe.validateRevenueSameLedger({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueSameLedger({ ...p, accepted: false })).toThrow();
    expect(() => fe.validateRevenueSameLedger({ ...p, months: p.months.slice(0, 11) })).toThrow();
    expect(fe.renderRevenueSameLedger(p)).toContain("收入同账逐月");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-same-ledger-head"');
    expect(html).toContain("js/membership-revenue-same-ledger.js");
  });
});
