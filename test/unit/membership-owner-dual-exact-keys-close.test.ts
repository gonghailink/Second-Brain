import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner dual-book exact keys at membership close 店主双账精确键 (price=null)", () => {
  it("frontend rejects ghost/reordered/array owner_share_summary", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
    expect(Object.keys(r.owner_share_summary)).toEqual([
      "same_ledger_share", "renewal_share", "books_agree",
      "same_ledger_owner_share_max", "renewal_owner_share_max",
      "same_ledger_owner_last_smallest", "renewal_owner_last_smallest",
      "shares_are_candidate_not_final",
    ]);
    expect(client.validateMembershipClose(r)).toBe(r);
    // Ghost key: values all correct, extra bucket must not pass.
    expect(() => client.validateMembershipClose({ ...r, owner_share_summary: { ...r.owner_share_summary, ghost_share: 0.9 } })).toThrow();
    // Reordered keys: same values, wrong order must not pass.
    const reordered: any = {};
    for (const k of Object.keys(r.owner_share_summary).reverse()) reordered[k] = r.owner_share_summary[k];
    expect(() => client.validateMembershipClose({ ...r, owner_share_summary: reordered })).toThrow();
    // Array carrying the fields must not pass.
    const arr: any = [];
    Object.assign(arr, r.owner_share_summary);
    expect(() => client.validateMembershipClose({ ...r, owner_share_summary: arr })).toThrow();
    // Missing key must not pass.
    const { renewal_share, ...missing } = r.owner_share_summary;
    expect(() => client.validateMembershipClose({ ...r, owner_share_summary: missing })).toThrow();
  });
});
