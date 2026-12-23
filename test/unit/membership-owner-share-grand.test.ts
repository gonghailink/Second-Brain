import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner share grand direct 店主份额大总核直核 (price=null)", () => {
  it("grand directly reverifies owner actual share, cap, last; frontend pins it", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true);
    expect(r.checks.map((c: any) => c.name)).toContain("revenue_owner_actual_share_grand_direct");
    expect(r.owner_share_of_platform_net).toBe(0.1);
    expect(r.owner_share_max).toBe(0.2);
    expect(r.owner_last_smallest).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("店主实际占平台净10%");
    expect(rendered).not.toContain("revenue_owner_actual_share_grand_direct");
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_of_platform_net: 0.19 })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_max: 0.5 })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_last_smallest: false })).toThrow();
  });
  it("grand exposes both-book owner share summary with candidate marker", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.owner_share_summary).toEqual({
      same_ledger_share: 0.1, renewal_share: 0.1, books_agree: true,
      owner_share_max: 0.2, owner_last_smallest: true,
      same_ledger_owner_share_max: 0.2, renewal_owner_share_max: 0.2,
      same_ledger_owner_last_smallest: true, renewal_owner_last_smallest: true,
      shares_are_candidate_not_final: true,
    });
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("双账店主份额/上限/最小最后一致");
    expect(rendered).toContain("候选非定版");
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, renewal_share: 0.19 } })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, shares_are_candidate_not_final: false } })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, renewal_owner_share_max: 0.5 } })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, renewal_owner_last_smallest: false } })).toThrow();
    const { owner_share_summary, ...noSummary } = r;
    expect(() => client.validateCockpitCloseGrandAcceptance(noSummary)).toThrow();
  });
});
