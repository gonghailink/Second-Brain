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
describe("owner renewal ratio multiple 店主续费倍数比 (price=null)", () => {
  it("exposes ratio multiple on three faces, frontend exact pin render", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
      { r: evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any, client: grandClient, render: "renderCockpitCloseGrandAcceptance", validate: "validateCockpitCloseGrandAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
      const h = r.owner_cap_headroom_summary;
      expect(h.cap_to_share_ratio_multiple).toBe(1);
      expect(h.headroom_to_share_ratio_multiple).toBe(1);
      expect(Object.keys(h).indexOf("cap_to_share_ratio_multiple")).toBe(Object.keys(h).indexOf("headroom_to_share_ratio_delta_direction") + 1);
      expect(Object.keys(h).indexOf("headroom_to_share_ratio_multiple")).toBe(Object.keys(h).indexOf("books_agree") - 4);
            const rendered = client[render](r);
      expect(rendered).toContain("续费上限倍数比1倍");
      expect(rendered).toContain("续费余量倍数比1倍");
                  expect(rendered).not.toContain("cap_to_share_ratio_multiple");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, cap_to_share_ratio_multiple: 1.5 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, headroom_to_share_ratio_multiple: 2 } })).toThrow();
      const { cap_to_share_ratio_multiple, ...rest } = h;
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: rest })).toThrow();
    }
  });
});
