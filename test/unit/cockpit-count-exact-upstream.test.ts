import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentClose, exactUpstreamChecks, UPSTREAM_CHECK_ORDER } from "../../src/lib/all-development-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all-development close upstream count faces exact order (price=null)", () => {
  it("four upstream faces pinned exact name/key order, filler/reorder/extra rejected", () => {
    expect(Object.keys(UPSTREAM_CHECK_ORDER)).toEqual(["mothership", "cockpit_membership", "package_total", "package_close"]);
    expect(UPSTREAM_CHECK_ORDER.mothership).toHaveLength(10);
    expect(UPSTREAM_CHECK_ORDER.cockpit_membership).toHaveLength(8);
    expect(UPSTREAM_CHECK_ORDER.package_total).toHaveLength(10);
    expect(UPSTREAM_CHECK_ORDER.package_close).toHaveLength(9);
    for (const [face, order] of Object.entries(UPSTREAM_CHECK_ORDER) as any) {
      const field = face.startsWith("package") ? "key" : "name";
      const good = order.map((n: string) => ({ [field]: n, pass: true }));
      expect(exactUpstreamChecks(good, field, order)).toBe(true);
      const filler = good.map((c: any) => ({ ...c })); filler[0][field] = "filler_check";
      expect(exactUpstreamChecks(filler, field, order)).toBe(false);
      const swapped = [...good]; [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      expect(exactUpstreamChecks(swapped, field, order)).toBe(false);
      expect(exactUpstreamChecks([...good, { [field]: "extra", pass: true }], field, order)).toBe(false);
      const failed = good.map((c: any) => ({ ...c })); failed[0].pass = false;
      expect(exactUpstreamChecks(failed, field, order)).toBe(false);
    }
  });
  it("integration still passes honest faces, price null undeployed", () => {
    const r = evaluateAllDevelopmentClose(buildCockpitBackends(fakeEnv()) as any, { today: "2026-12-23" }) as any;
    expect(r.close_pass).toBe(true); expect(r.price).toBeNull();
    expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false); expect(r.sellable).toBe(0);
  });
});
