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
describe("owner renewal headroom delta relative 店主续费余量差相对差方向 (price=null)", () => {
  it("exposes relative deltas and direction on three faces, frontend exact pin render", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      // relative to same-ledger base, derived not hardcoded
      expect(h.headroom_delta_relative).toBeCloseTo(h.headroom_delta / Math.abs(h.same_ledger_headroom), 12);
      expect(h.headroom_delta_relative).toBeCloseTo(0, 12);
      expect(h.cap_utilization_delta_relative).toBeCloseTo(h.cap_utilization_delta / Math.abs(h.same_ledger_cap_utilization), 12);
      expect(h.cap_utilization_delta_relative).toBeCloseTo(0, 12);
      expect(h.headroom_delta_direction).toBe("equal");
      expect(Object.keys(h).slice(-15)).toEqual(["headroom_delta_relative", "cap_utilization_delta_relative", "cap_utilization_delta_direction", "headroom_delta_direction", "cap_to_share_ratio_delta_relative", "headroom_to_share_ratio_delta_relative", "cap_to_share_ratio_delta_direction", "headroom_to_share_ratio_delta_direction", "cap_to_share_ratio_multiple", "headroom_to_share_ratio_multiple", "cap_to_share_ratio_multiple_direction", "headroom_to_share_ratio_multiple_direction", "ratio_multiples_agree", "books_agree", "shares_are_candidate_not_final"]);
      const rendered = client[render](r);
      expect(rendered).toContain("续费余量相对差0%");
      expect(rendered).toContain("续费占上限相对差0%");
      expect(rendered).toContain("余量差方向两账相同");
      expect(rendered).not.toContain("headroom_delta_relative");
      expect(rendered).not.toContain("headroom_delta_direction");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_delta_relative: 0.01 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_utilization_delta_relative: null } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_delta_direction: "renewal_higher" } })).toThrow();
      const { headroom_delta_relative, ...rest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: rest })).toThrow();
    }
  });
});
