import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("membership close candidate shares exposure (price=null)", () => {
  it("backend exposes candidate_shares exact order/values beside actual shares", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(Object.keys(r.candidate_shares)).toEqual(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"]);
    expect(r.candidate_shares).toEqual({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 });
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
  });
  it("frontend pins candidate_shares fail-closed and renders Chinese", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(client.renderMembershipClose(r)).toContain("候选份额运行40%/开发30%/储备20%/店主10%/套现0%");
    expect(() => client.validateMembershipClose({ ...r, candidate_shares: undefined })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, candidate_shares: { ...r.candidate_shares, cashout: 5 } })).toThrow();
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    expect(() => client.validateMembershipClose({ ...r, candidate_shares: reordered })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, candidate_shares: [40,30,20,10,0] })).toThrow();
  });
});
