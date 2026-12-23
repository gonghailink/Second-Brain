import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner share dual-book mothership total exact 店主份额双账母舰总核精确键 (price=null)", () => {
  it("summary/shares exact keys, ghost keys rejected, render actual dual shares", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.total_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(Object.keys(r.owner_share_summary)).toEqual([
      "same_ledger_share","renewal_share","books_agree",
      "same_ledger_owner_share_max","renewal_owner_share_max",
      "same_ledger_owner_last_smallest","renewal_owner_last_smallest",
      "shares_are_candidate_not_final",
    ]);
    const rendered = client.renderMothershipTotalAcceptance(r);
    expect(rendered).toContain("双账店主份额 同账10% · 续费10%");
    expect(rendered).toContain("双账店主上限20%");
    expect(() => client.validateMothershipTotalAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, ghost: 1 } })).toThrow();
    expect(() => client.validateMothershipTotalAcceptance({ ...r, same_ledger_actual_shares: { ...r.same_ledger_actual_shares, ghost_bucket: 0 } })).toThrow();
    expect(() => client.validateMothershipTotalAcceptance({ ...r, renewal_ledger_actual_shares: { ...r.renewal_ledger_actual_shares, ghost_bucket: 0 } })).toThrow();
    expect(() => client.validateMothershipTotalAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, books_agree: false } })).toThrow();
  });
});
