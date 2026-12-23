import { describe, expect, it } from "vitest";
import { evaluateRevenueRenewalLedger, planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-renewal-ledger.js";
import { readFileSync } from "node:fs";
const good = {
  annual_subscribers: 10,
  renewers: 7,
  refund_cycle2: { subscribers: 1, at_month: 18 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
describe("revenue renewal ledger monthly", () => {
  it("plan truly simulated 24 months two cycles, price null", () => {
    const p = planRevenueRenewalLedger();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.accepted).toBe(true); expect(p.sellable).toBe(0); expect(p.transactions).toBe(0);
    expect(p.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(p.months).toHaveLength(24);
    expect(p.months[11].deferred_end_units).toBe(0);
    expect(p.months[23].deferred_end_units).toBe(0);
  });
  it("renewal cash only from renewers, churn stops recognising, refund = unearned", () => {
    const r = evaluateRevenueRenewalLedger(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    // cash 10*10 + 7*10 = 170; recognised 100 + (6*10 + 5) = 165; refunded 5
    expect(r.totals.cash_units).toBe(170);
    expect(r.totals.recognized_units).toBe(165);
    expect(r.totals.refunded_units).toBe(5);
    expect(r.months[11].cum_cash_units).toBe(100);
    expect(r.months[12].cum_cash_units).toBe(170);
    expect(r.months[12].recognized_month_units).toBeLessThan(r.months[11].recognized_month_units);
    for (const m of r.months) {
      expect(Math.abs(m.cum_cash_units - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units))).toBeLessThan(0.001);
    }
    expect(r.derived_allocation.cashout_units).toBe(0);
  });
  it("drift fails loudly, garbage throws", () => {
    expect(evaluateRevenueRenewalLedger({ ...good, platform_share_of_agent_pct: 90 }).accepted).toBe(false);
    expect(() => evaluateRevenueRenewalLedger("x" as never)).toThrow();
    expect(() => evaluateRevenueRenewalLedger({ ...good, renewers: 11 })).toThrow();
    expect(() => evaluateRevenueRenewalLedger({ ...good, refund_cycle2: { subscribers: 1, at_month: 6 } })).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueRenewalLedger();
    expect(fe.validateRevenueRenewalLedger(p)).toBe(p);
    expect(() => fe.validateRevenueRenewalLedger({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueRenewalLedger({ ...p, accepted: false })).toThrow();
    expect(() => fe.validateRevenueRenewalLedger({ ...p, months: p.months.slice(0, 12) })).toThrow();
    expect(fe.renderRevenueRenewalLedger(p)).toContain("收入续费逐月");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-renewal-ledger-head"');
    expect(html).toContain("js/membership-revenue-renewal-ledger.js");
  });
});
