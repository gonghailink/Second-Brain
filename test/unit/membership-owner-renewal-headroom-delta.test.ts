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
describe("owner renewal headroom delta 店主续费余量差 (price=null)", () => {
  it("exposes absolute headroom/utilization deltas on three faces, frontend exact pin render", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      expect(h.headroom_delta).toBeCloseTo(h.renewal_headroom - h.same_ledger_headroom, 12);
      expect(h.headroom_delta).toBeCloseTo(0, 12);
      expect(h.cap_utilization_delta).toBeCloseTo(h.renewal_cap_utilization - h.same_ledger_cap_utilization, 12);
      expect(h.cap_utilization_delta).toBeCloseTo(0, 12);
      const rendered = client[render](r);
      expect(rendered).toContain("续费余量差0%");
      expect(rendered).toContain("续费占上限差0%");
      expect(rendered).not.toContain("headroom_delta");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_delta: 0.01 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_utilization_delta: null } })).toThrow();
    }
  });
});
