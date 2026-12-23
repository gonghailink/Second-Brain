import { describe, expect, it } from "vitest";
import { evaluateRevenueTrueClose, planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-true-close.js";
import { readFileSync } from "node:fs";
const good = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};
describe("revenue true close", () => {
  it("plan truly evaluated on canonical sample, price null", () => {
    const p = planRevenueTrueClose();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.accepted).toBe(true); expect(p.sellable).toBe(0); expect(p.transactions).toBe(0);
    expect(p.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(Object.values(p.face_verdicts).every(Boolean)).toBe(true);
  });
  it("allocation derived from ledger totals, same numbers end to end", () => {
    const r = evaluateRevenueTrueClose(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    expect(r.derived_allocation.recognized_units).toBe(r.totals.recognized_units);
    expect(r.derived_allocation.deferred_reserved_units).toBe(r.totals.deferred_units);
    expect(r.derived_allocation.refunded_units).toBe(r.totals.refunded_units);
    expect(r.derived_allocation.cashout_units).toBe(0);
  });
  it("drift fails loudly: platform share out of 60-70, addon identity broken, garbage throws", () => {
    expect(evaluateRevenueTrueClose({ ...good, platform_share_of_agent_pct: 90 }).accepted).toBe(false);
    expect(evaluateRevenueTrueClose({ ...good, addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 1, deferred_units: 0, refunded_units: 0 }] }).accepted).toBe(false);
    expect(() => evaluateRevenueTrueClose("x" as never)).toThrow();
    expect(() => evaluateRevenueTrueClose({ ...good, agent_channel_share_of_recognized: 2 })).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueTrueClose();
    expect(fe.validateRevenueTrueClose(p)).toBe(p);
    expect(() => fe.validateRevenueTrueClose({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, accepted: false })).toThrow();
    expect(() => fe.validateRevenueTrueClose({ ...p, face_verdicts: { ...p.face_verdicts, revenue_ledger_acceptance: false } })).toThrow();
    expect(fe.renderRevenueTrueClose(p)).toContain("收入真判定收尾");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-true-close-head"');
    expect(html).toContain("js/membership-revenue-true-close.js");
  });
});
