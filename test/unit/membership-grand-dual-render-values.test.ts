import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("grand dual-book owner render values 大总核双账逐账实际值渲染 (price=null)", () => {
  it("renders per-book share and cap from owner_share_summary, not hardcoded text", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    const rendered = client.renderCockpitCloseGrandAcceptance(r);
    expect(rendered).toContain("双账店主份额 同账10% · 续费10%");
    expect(rendered).toContain("双账店主上限 同账20% · 续费20%");
    expect(rendered).toContain("双账店主份额/上限/最小最后一致");
    expect(rendered).not.toContain("owner_share_summary");
    expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, owner_share_summary: { ...r.owner_share_summary, books_agree: false } })).toThrow();
  });
});
