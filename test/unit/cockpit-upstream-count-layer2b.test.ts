import { describe, expect, it } from "vitest";
import { exactChecks, UPSTREAM_ORDERS_LAYER2 } from "../../src/lib/upstream-check-order-core";
import { evaluateCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { evaluateCockpitCloseTotalAcceptance } from "../../src/lib/cockpit-close-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("upstream count second layer closing faces exact order (price=null)", () => {
  it("five closing upstream faces pinned exact, filler/reorder/extra/fail rejected", () => {
    expect(Object.keys(UPSTREAM_ORDERS_LAYER2)).toEqual(["mothership_close", "cockpit_membership_final", "closing_stage", "mothership_final", "package_close"]);
    expect(Object.values(UPSTREAM_ORDERS_LAYER2).map((o) => o.length)).toEqual([10, 8, 7, 9, 9]);
    for (const [face, order] of Object.entries(UPSTREAM_ORDERS_LAYER2) as any) {
      const field = face === "package_close" ? "key" : "name";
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
  it("integration closing verdicts pass honest faces, price null undeployed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const s = evaluateCockpitClosingStageAcceptance(b, { today: "2026-12-23" }) as any;
    expect(s.stage_pass).toBe(true); expect(s.price).toBeNull(); expect(s.deployed).toBe(false); expect(s.can_deploy).toBe(false);
    const t = evaluateCockpitCloseTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(t.total_pass).toBe(true); expect(t.price).toBeNull(); expect(t.deployed).toBe(false); expect(t.can_deploy).toBe(false);
  });
});
