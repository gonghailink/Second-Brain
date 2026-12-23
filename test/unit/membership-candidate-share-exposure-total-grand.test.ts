import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import totalClient from "../../public/js/mothership-total-acceptance.js";
// @ts-expect-error plain JS client
import grandClient from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const WANT = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
describe("candidate shares exposure total+grand (price=null)", () => {
  it("mothership total backend+frontend expose candidate_shares exact", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(Object.keys(r.candidate_shares)).toEqual(Object.keys(WANT));
    expect(r.candidate_shares).toEqual(WANT);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
    expect(totalClient.renderMothershipTotalAcceptance(r)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%");
    expect(() => totalClient.validateMothershipTotalAcceptance({ ...r, candidate_shares: undefined })).toThrow();
    expect(() => totalClient.validateMothershipTotalAcceptance({ ...r, candidate_shares: { ...WANT, cashout: 5 } })).toThrow();
    expect(() => totalClient.validateMothershipTotalAcceptance({ ...r, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
  });
  it("cockpit grand backend+frontend expose candidate_shares exact", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(Object.keys(r.candidate_shares)).toEqual(Object.keys(WANT));
    expect(r.candidate_shares).toEqual(WANT);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
    expect(grandClient.renderCockpitCloseGrandAcceptance(r)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%");
    expect(() => grandClient.validateCockpitCloseGrandAcceptance({ ...r, candidate_shares: undefined })).toThrow();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(() => grandClient.validateCockpitCloseGrandAcceptance({ ...r, candidate_shares: reordered })).toThrow();
  });
});
