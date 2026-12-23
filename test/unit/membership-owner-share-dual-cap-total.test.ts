import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner share dual-book cap at mothership total 店主份额双账上限母舰总核 (price=null)", () => {
  it("total exposes both-book cap/last summary, frontend pins and renders", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.total_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(r.owner_share_summary).toEqual({
      same_ledger_share: 0.1, renewal_share: 0.1, books_agree: true,
      same_ledger_owner_share_max: 0.2, renewal_owner_share_max: 0.2,
      same_ledger_owner_last_smallest: true, renewal_owner_last_smallest: true,
      shares_are_candidate_not_final: true,
    });
    const rendered = client.renderMothershipTotalAcceptance(r);
    expect(rendered).toContain("双账店主上限20%");
    expect(rendered).toContain("最小最后");
    expect(() => client.validateMothershipTotalAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, renewal_owner_share_max: 0.5 } })).toThrow();
    expect(() => client.validateMothershipTotalAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, same_ledger_owner_last_smallest: false } })).toThrow();
    const { owner_share_summary, ...noSummary } = r;
    expect(() => client.validateMothershipTotalAcceptance(noSummary)).toThrow();
  });
});
