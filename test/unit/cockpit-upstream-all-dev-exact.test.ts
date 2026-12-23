import { describe, expect, it } from "vitest";
import { exactChecks, UPSTREAM_ORDERS_ALL_DEV } from "../../src/lib/upstream-check-order-core";
import { evaluateAllDevelopmentAcceptance } from "../../src/lib/all-development-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all-development upstream faces exact order (price=null)", () => {
  it("seven upstream faces pinned exact 9/9/7/8/18/7/7=65, filler/reorder/extra/fail rejected", () => {
    expect(Object.keys(UPSTREAM_ORDERS_ALL_DEV)).toEqual(["close", "mothership_final", "progress", "ops", "membership_close", "cockpit_total", "stage_record"]);
    expect(Object.values(UPSTREAM_ORDERS_ALL_DEV).map((o) => o.length)).toEqual([9, 9, 7, 8, 18, 7, 7]);
    for (const order of Object.values(UPSTREAM_ORDERS_ALL_DEV)) {
      const good = order.map((n) => ({ name: n, pass: true }));
      expect(exactChecks(good, "name", order)).toBe(true);
      const filler: { name: string; pass: boolean }[] = good.map((c) => ({ ...c })); filler[0].name = "filler_check";
      expect(exactChecks(filler, "name", order)).toBe(false);
      const swapped = [...good]; [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      expect(exactChecks(swapped, "name", order)).toBe(false);
      expect(exactChecks([...good, { name: "extra", pass: true }], "name", order)).toBe(false);
      const failed = good.map((c) => ({ ...c })); failed[0].pass = false;
      expect(exactChecks(failed, "name", order)).toBe(false);
    }
  });
  it("integration all-development passes honest faces, price null undeployed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.acceptance_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
});
