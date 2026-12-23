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
describe("owner renewal cap multiple delta 店主续费上限倍数差 (price=null)", () => {
  it("exposes renewal-vs-same cap/headroom multiple deltas on three faces, fail-closed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      // cap multiple 2 both books, headroom multiple 1 both: delta magnitude
      // was invisible (only books_agree boolean), drift size unquantified.
      expect(h.cap_to_share_ratio_delta).toBeCloseTo(0, 9);
      expect(h.headroom_to_share_ratio_delta).toBeCloseTo(0, 9);
      expect(Object.keys(h).slice(-19)).toEqual(["cap_to_share_ratio_delta", "headroom_to_share_ratio_delta", "headroom_delta", "cap_utilization_delta", "headroom_delta_relative", "cap_utilization_delta_relative", "cap_utilization_delta_direction", "headroom_delta_direction", "cap_to_share_ratio_delta_relative", "headroom_to_share_ratio_delta_relative", "cap_to_share_ratio_delta_direction", "headroom_to_share_ratio_delta_direction", "cap_to_share_ratio_multiple", "headroom_to_share_ratio_multiple", "cap_to_share_ratio_multiple_direction", "headroom_to_share_ratio_multiple_direction", "ratio_multiples_agree", "books_agree", "shares_are_candidate_not_final"]);
      const rendered = client[render](r);
      expect(rendered).toContain("续费上限倍数差0倍");
      expect(rendered).not.toContain("cap_to_share_ratio_delta");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_to_share_ratio_delta: 1 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_to_share_ratio_delta: null } })).toThrow();
      const { cap_to_share_ratio_delta, ...hRest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: hRest })).toThrow();
    }
  });
});
