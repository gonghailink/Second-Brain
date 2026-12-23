import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import closeClient from "../../public/js/membership-close.js";
// @ts-expect-error plain JS client
import totalClient from "../../public/js/mothership-total-acceptance.js";
// @ts-expect-error plain JS client
import grandClient from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner renewal utilization delta direction 店主续费占上限相对差方向 (price=null)", () => {
  it("exposes cap utilization delta direction on three faces, frontend exact pin render", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      // direction derived from the two utilization books, not hardcoded
      const expected = h.renewal_cap_utilization === h.same_ledger_cap_utilization ? "equal"
        : h.renewal_cap_utilization > h.same_ledger_cap_utilization ? "renewal_higher" : "renewal_lower";
      expect(h.cap_utilization_delta_direction).toBe(expected);
      expect(h.cap_utilization_delta_direction).toBe("equal");
      expect(Object.keys(h).indexOf("cap_utilization_delta_direction")).toBe(Object.keys(h).indexOf("headroom_delta_direction") - 1);
      const rendered = client[render](r);
      expect(rendered).toContain("续费占上限相对差0%");
      expect(rendered).toContain("占上限差方向两账相同");
      expect(rendered).not.toContain("cap_utilization_delta_direction");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_utilization_delta_direction: "renewal_higher" } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_utilization_delta_direction: null } })).toThrow();
      const { cap_utilization_delta_direction, ...rest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: rest })).toThrow();
    }
  });
});
