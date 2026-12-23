import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
describe("grand dual-book exact key order 大总核双账实际值键序精确 (price=null)", () => {
  it("rejects reordered owner_share_summary and reordered dual actual shares, accepts canonical", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(() => client.validateCockpitCloseGrandAcceptance(r)).not.toThrow();
    // Same values, reversed key order: ghost reorder must fail closed.
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: reversed(r.owner_share_summary) })).toThrow();
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, same_ledger_actual_shares: reversed(r.same_ledger_actual_shares), renewal_ledger_actual_shares: reversed(r.renewal_ledger_actual_shares) })).toThrow();
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("双账店主份额 同账10% · 续费10%");
    expect(rendered).not.toContain("owner_share_summary");
  });
});
