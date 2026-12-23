import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner dual-book exact keys at grand 店主双账精确键大总核 (price=null)", () => {
  it("frontend rejects ghost/reordered/array owner_share_summary", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0); expect(r.deployed).toBe(false);
    expect(Object.keys(r.owner_share_summary)).toEqual([
      "same_ledger_share", "renewal_share", "books_agree",
      "owner_share_max", "owner_last_smallest",
      "same_ledger_owner_share_max", "renewal_owner_share_max",
      "same_ledger_owner_last_smallest", "renewal_owner_last_smallest",
      "shares_are_candidate_not_final",
    ]);
    expect(client.validateCockpitCloseGrandAcceptance(r)).toBe(r);
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, ghost_share: 0.9 } })).toThrow();
    const reordered: any = {};
    for (const k of Object.keys(r.owner_share_summary).reverse()) reordered[k] = r.owner_share_summary[k];
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: reordered })).toThrow();
    const arr: any = [];
    Object.assign(arr, r.owner_share_summary);
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: arr })).toThrow();
    const { renewal_share, ...missing } = r.owner_share_summary;
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: missing })).toThrow();
  });
});
