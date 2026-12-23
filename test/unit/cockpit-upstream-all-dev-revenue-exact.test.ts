import { describe, expect, it } from "vitest";
import { exactNames, UPSTREAM_ORDERS_ALL_DEV_REVENUE } from "../../src/lib/upstream-check-order-core";
import { evaluateAllDevelopmentAcceptance } from "../../src/lib/all-development-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all-development revenue upstream exact name order (price=null)", () => {
  it("five name lists pinned exact 8/6/9/8/9=40, filler/reorder/extra rejected", () => {
    expect(Object.keys(UPSTREAM_ORDERS_ALL_DEV_REVENUE)).toEqual(["revenue_total_checks", "revenue_total_faces", "revenue_true_close", "revenue_same_ledger", "revenue_renewal_ledger"]);
    expect(Object.values(UPSTREAM_ORDERS_ALL_DEV_REVENUE).map((o) => o.length)).toEqual([8, 6, 9, 8, 9]);
    for (const order of Object.values(UPSTREAM_ORDERS_ALL_DEV_REVENUE)) {
      expect(exactNames([...order], order)).toBe(true);
      const filler: string[] = [...order]; filler[0] = "filler_check";
      expect(exactNames(filler, order)).toBe(false);
      const swapped = [...order]; [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      expect(exactNames(swapped, order)).toBe(false);
      expect(exactNames([...order, "extra"], order)).toBe(false);
      expect(exactNames(order.slice(1), order)).toBe(false);
    }
  });
  it("integration all-development passes honest faces, price null undeployed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.acceptance_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
});
