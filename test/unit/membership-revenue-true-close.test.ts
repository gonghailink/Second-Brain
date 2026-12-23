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
  it("allocation buckets pinned: detail exposed, exact shares, frontend tamper rejected", () => {
    const r = evaluateRevenueTrueClose(good);
    const d = r.derived_allocation as unknown as Record<string, number>;
    const shares = (r as unknown as { allocation_shares: Record<string, number> }).allocation_shares;
    expect(r.check_results.map((c) => c.name)).toContain("allocation_buckets_pinned");
    expect(shares).toEqual({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 });
    const buckets = d.running_cost_units + d.development_units + d.survival_reserve_units + d.owner_living_units;
    expect(Math.abs(buckets - d.platform_net_units)).toBeLessThan(1e-3);
    expect(Math.abs(d.running_cost_units - (d.platform_net_units * 40) / 100)).toBeLessThan(1e-3);
    expect(Math.abs(d.owner_living_units - (d.platform_net_units * 10) / 100)).toBeLessThan(1e-3);
    expect(Math.abs(d.platform_net_units + d.agent_share_units - d.recognized_units)).toBeLessThan(1e-3);
    expect(Math.abs(d.agent_channel_recognized_units - (d.platform_from_agent_units + d.agent_share_units))).toBeLessThan(1e-3);
    const p = planRevenueTrueClose();
    const tampered = { ...p, derived_allocation: { ...p.derived_allocation, owner_living_units: (p.derived_allocation as unknown as Record<string, number>).owner_living_units + 1 } };
    expect(() => fe.validateRevenueTrueClose(tampered)).toThrow();
    const swapped = { ...p, derived_allocation: { ...p.derived_allocation,
      development_units: (p.derived_allocation as unknown as Record<string, number>).survival_reserve_units,
      survival_reserve_units: (p.derived_allocation as unknown as Record<string, number>).development_units } };
    expect(() => fe.validateRevenueTrueClose(swapped)).toThrow();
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
