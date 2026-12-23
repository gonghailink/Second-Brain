import { describe, expect, it } from "vitest";
import { evaluateRevenueTotalAcceptance, planRevenueTotalAcceptance } from "../../src/lib/revenue-total-acceptance-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-revenue-total-acceptance.js";
import { readFileSync } from "node:fs";
const good = { recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5, agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0 };
describe("revenue total acceptance", () => {
  it("plan aggregates six revenue faces, price null", () => {
    const p = planRevenueTotalAcceptance();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.faces.length).toBe(6); expect(p.sellable).toBe(0); expect(p.transactions).toBe(0);
    expect(p.pending).toEqual(["final_price","payment_opening","deployment"]);
    expect(p.identity).toBe("cash=recognized+deferred+refunded");
  });
  it("balanced sample passes total, survival separate", () => {
    const r = evaluateRevenueTotalAcceptance(good);
    expect(r.accepted).toBe(true); expect(r.failed_checks).toEqual([]);
    expect(r.price).toBeNull();
  });
  it("drift fails loudly, garbage throws", () => {
    expect(evaluateRevenueTotalAcceptance({ ...good, cashout_units: 1 }).accepted).toBe(false);
    expect(() => evaluateRevenueTotalAcceptance("x" as never)).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planRevenueTotalAcceptance();
    expect(fe.validateRevenueTotalAcceptance(p)).toBe(p);
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, price: 20 })).toThrow();
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, faces: [] })).toThrow();
    expect(fe.renderRevenueTotalAcceptance(p)).toContain("收入总核验收");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-revenue-total-acceptance-head"');
    expect(html).toContain("js/membership-revenue-total-acceptance.js");
  });
  it("six faces truly evaluated, not just plan fields", () => {
    const p = planRevenueTotalAcceptance() as any;
    expect(p.face_verdicts).toEqual({
      package_revenue_audit: true, revenue_ledger_acceptance: true,
      revenue_fuel: true, income_allocation_acceptance: true,
      revenue_final_acceptance: true, revenue_allocation_total: true,
    });
    expect(p.checks).toContain("six_faces_all_accepted");
    const r = evaluateRevenueTotalAcceptance(good) as any;
    expect(r.face_verdicts.income_allocation_acceptance).toBe(true);
    expect(evaluateRevenueTotalAcceptance({ ...good, cashout_units: 1 }).failed_checks)
      .toContain("six_faces_all_accepted");
    expect(() => fe.validateRevenueTotalAcceptance({ ...p, face_verdicts: { ...p.face_verdicts, revenue_fuel: false } })).toThrow();
  });
});
