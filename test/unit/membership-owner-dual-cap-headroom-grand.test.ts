import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner dual-book cap headroom grand 店主双账上限余量大总核 (price=null)", () => {
  it("exposes per-book headroom to the 20% cap and renders it, fail-closed on drift", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.sellable).toBe(0);
    const h = r.owner_cap_headroom_summary;
    expect(h).toBeTruthy();
    expect(Object.keys(h)).toEqual([
      "same_ledger_headroom", "renewal_headroom",
      "same_ledger_cap_utilization", "renewal_cap_utilization",
      "same_ledger_headroom_to_share_ratio", "renewal_headroom_to_share_ratio",
      "same_ledger_cap_to_share_ratio", "renewal_cap_to_share_ratio", "cap_to_share_ratio_delta", "headroom_to_share_ratio_delta", "headroom_delta", "cap_utilization_delta", "headroom_delta_relative", "cap_utilization_delta_relative", "cap_utilization_delta_direction", "headroom_delta_direction", "cap_to_share_ratio_delta_relative", "headroom_to_share_ratio_delta_relative", "cap_to_share_ratio_delta_direction", "headroom_to_share_ratio_delta_direction", "cap_to_share_ratio_multiple", "headroom_to_share_ratio_multiple", "cap_to_share_ratio_multiple_direction", "headroom_to_share_ratio_multiple_direction", "ratio_multiples_agree",
      "books_agree", "shares_are_candidate_not_final",
    ]);
    // share 10% vs cap 20%: headroom 10pp, utilization 50%, both books
    expect(h.same_ledger_headroom).toBeCloseTo(0.1, 9);
    expect(h.renewal_headroom).toBeCloseTo(0.1, 9);
    expect(h.same_ledger_cap_utilization).toBeCloseTo(0.5, 9);
    expect(h.renewal_cap_utilization).toBeCloseTo(0.5, 9);
    expect(h.books_agree).toBe(true);
    expect(h.shares_are_candidate_not_final).toBe(true);
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("双账店主上限余量 同账10% · 续费10%");
    expect(rendered).toContain("占上限50%");
    expect(rendered).not.toContain("owner_cap_headroom_summary");
    // drift / ghost key / missing must fail closed
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_cap_headroom_summary: { ...h, renewal_headroom: 0.09 } })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_cap_headroom_summary: { ...h, ghost: 1 } })).toThrow();
    const { owner_cap_headroom_summary, ...rest } = r;
    expect(() => client.validateCockpitCloseGrandAcceptance(rest)).toThrow();
  });
});
