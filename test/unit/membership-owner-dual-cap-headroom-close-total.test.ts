import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import closeClient from "../../public/js/membership-close.js";
import totalClient from "../../public/js/mothership-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const KEYS = ["same_ledger_headroom", "renewal_headroom", "same_ledger_cap_utilization", "renewal_cap_utilization", "same_ledger_headroom_to_share_ratio", "renewal_headroom_to_share_ratio", "same_ledger_cap_to_share_ratio", "renewal_cap_to_share_ratio", "cap_to_share_ratio_delta", "headroom_to_share_ratio_delta", "headroom_delta", "cap_utilization_delta", "headroom_delta_relative", "cap_utilization_delta_relative", "cap_utilization_delta_direction", "headroom_delta_direction", "cap_to_share_ratio_delta_relative", "headroom_to_share_ratio_delta_relative", "cap_to_share_ratio_delta_direction", "headroom_to_share_ratio_delta_direction", "cap_to_share_ratio_multiple", "headroom_to_share_ratio_multiple", "cap_to_share_ratio_multiple_direction", "headroom_to_share_ratio_multiple_direction", "ratio_multiples_agree", "books_agree", "shares_are_candidate_not_final"];
describe("owner dual-book cap headroom close+total 店主双账上限余量收尾母舰总核 (price=null)", () => {
  it("exposes per-book headroom on both faces and renders it, fail-closed on drift", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const faces: { r: any; client: Record<string, any>; render: string; validate: string }[] = [
      { r: evaluateMembershipClose(b, { today: "2026-12-23" }) as any, client: closeClient, render: "renderMembershipClose", validate: "validateMembershipClose" },
      { r: evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any, client: totalClient, render: "renderMothershipTotalAcceptance", validate: "validateMothershipTotalAcceptance" },
    ];
    for (const { r, client, render, validate } of faces) {
      expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.sellable).toBe(0);
      const h = r.owner_cap_headroom_summary;
      expect(h).toBeTruthy();
      expect(Object.keys(h)).toEqual(KEYS);
      expect(h.same_ledger_headroom).toBeCloseTo(0.1, 9);
      expect(h.renewal_headroom).toBeCloseTo(0.1, 9);
      expect(h.same_ledger_cap_utilization).toBeCloseTo(0.5, 9);
      expect(h.renewal_cap_utilization).toBeCloseTo(0.5, 9);
      expect(h.books_agree).toBe(true);
      expect(h.shares_are_candidate_not_final).toBe(true);
      const rendered = client[render](r);
      expect(rendered).toContain("双账店主上限余量 同账10% · 续费10%");
      expect(rendered).toContain("占上限50%");
      expect(rendered).not.toContain("owner_cap_headroom_summary");
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, renewal_headroom: 0.09 } })).toThrow();
      expect(() => client[validate]({ ...r, owner_cap_headroom_summary: { ...h, ghost: 1 } })).toThrow();
      const { owner_cap_headroom_summary, ...rest } = r;
      expect(() => client[validate](rest)).toThrow();
    }
  });
});
