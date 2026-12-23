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
describe("owner renewal multiple direction 店主续费倍数方向 (price=null)", () => {
  it("exposes multiple direction + agreement on three faces, frontend exact pin render", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      expect(h.cap_to_share_ratio_multiple_direction).toBe("equal");
      expect(h.headroom_to_share_ratio_multiple_direction).toBe("equal");
      expect(h.ratio_multiples_agree).toBe(true);
      const keys = Object.keys(h);
      expect(keys.indexOf("cap_to_share_ratio_multiple_direction")).toBe(keys.indexOf("headroom_to_share_ratio_multiple") + 1);
      expect(keys.indexOf("ratio_multiples_agree")).toBe(keys.indexOf("books_agree") - 1);
      const rendered = client[render](r);
      expect(rendered).toContain("续费上限倍数方向两账相同");
      expect(rendered).toContain("续费余量倍数方向两账相同");
      expect(rendered).toContain("上限余量倍数一致");
      expect(rendered).not.toContain("cap_to_share_ratio_multiple_direction");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_to_share_ratio_multiple_direction: "renewal_higher" } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_to_share_ratio_multiple_direction: "renewal_lower" } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, ratio_multiples_agree: false } })).toThrow();
      const { ratio_multiples_agree, ...rest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: rest })).toThrow();
    }
  });
});
