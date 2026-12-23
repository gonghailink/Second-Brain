import { describe, expect, it } from "vitest";
import { exactChecks, UPSTREAM_ORDERS } from "../../src/lib/upstream-check-order-core";
import { evaluateMothershipClose } from "../../src/lib/mothership-close-core";
import { planCockpitMembershipFinalAcceptance } from "../../src/lib/cockpit-membership-final-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("second-layer upstream count faces exact order (price=null)", () => {
  it("five upstream faces pinned exact, filler/reorder/extra/fail rejected", () => {
    expect(Object.keys(UPSTREAM_ORDERS)).toEqual(["cockpit_close", "cockpit_final", "package_final", "revenue_ledger", "copy_final"]);
    const lens = Object.values(UPSTREAM_ORDERS).map((o) => o.length);
    expect(lens).toEqual([7, 13, 13, 7, 8]);
    for (const [face, order] of Object.entries(UPSTREAM_ORDERS) as any) {
      const field = face === "copy_final" ? "key" : "name";
      const good = order.map((n: string) => ({ [field]: n, pass: true }));
      expect(exactChecks(good, field, order)).toBe(true);
      const filler = good.map((c: any) => ({ ...c })); filler[0][field] = "filler_check";
      expect(exactChecks(filler, field, order)).toBe(false);
      const swapped = [...good]; [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      expect(exactChecks(swapped, field, order)).toBe(false);
      expect(exactChecks([...good, { [field]: "extra", pass: true }], field, order)).toBe(false);
      const failed = good.map((c: any) => ({ ...c })); failed[0].pass = false;
      expect(exactChecks(failed, field, order)).toBe(false);
    }
  });
  it("integration verdicts still pass honest faces, price null undeployed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const m = evaluateMothershipClose(b, { today: "2026-12-23" }) as any;
    expect(m.close_pass).toBe(true); expect(m.price).toBeNull(); expect(m.deployed).toBe(false);
    const c = planCockpitMembershipFinalAcceptance(b) as any;
    expect(c.aligned).toBe(true); expect(c.price).toBeNull(); expect(c.deployed).toBe(false);
    expect(c.summary.cockpit_checks).toBe(13);
    expect(c.summary.package_checks).toBe(13);
    expect(c.summary.copy_checks).toBe(8);
  });
});
