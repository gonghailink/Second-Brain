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
const KEYS = ["same_ledger_headroom", "renewal_headroom", "same_ledger_cap_utilization", "renewal_cap_utilization", "same_ledger_headroom_to_share_ratio", "renewal_headroom_to_share_ratio", "same_ledger_cap_to_share_ratio", "renewal_cap_to_share_ratio", "cap_to_share_ratio_delta", "headroom_to_share_ratio_delta", "headroom_delta", "cap_utilization_delta", "headroom_delta_relative", "cap_utilization_delta_relative", "cap_utilization_delta_direction", "headroom_delta_direction", "cap_to_share_ratio_delta_relative", "headroom_to_share_ratio_delta_relative", "cap_to_share_ratio_delta_direction", "headroom_to_share_ratio_delta_direction", "cap_to_share_ratio_multiple", "headroom_to_share_ratio_multiple", "cap_to_share_ratio_multiple_direction", "headroom_to_share_ratio_multiple_direction", "ratio_multiples_agree", "books_agree", "shares_are_candidate_not_final"];
describe("owner dual-book cap headroom multiple 店主双账上限为份额倍数 (price=null)", () => {
  it("exposes cap-to-share multiple on three faces, renders renewal multiples, fail-closed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      expect(Object.keys(h)).toEqual(KEYS);
      // cap 20% vs share 10% => share could grow to 2x before cap;
      // headroom alone (1x) does not say the ceiling multiple.
      expect(h.same_ledger_cap_to_share_ratio).toBeCloseTo(2, 9);
      expect(h.renewal_cap_to_share_ratio).toBeCloseTo(2, 9);
      expect(h.books_agree).toBe(true);
      const rendered = client[render](r);
      expect(rendered).toContain("上限为份额2倍");
      expect(rendered).toContain("续费余量为份额1倍");
      expect(rendered).not.toContain("cap_to_share");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, same_ledger_cap_to_share_ratio: 3 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, renewal_cap_to_share_ratio: null } })).toThrow();
      const { same_ledger_cap_to_share_ratio, ...hRest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: hRest })).toThrow();
    }
  });
});
