import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("same-ledger all-bucket actual shares reverified at membership close", () => {
  it("close re-verifies every bucket actual share on both monthly faces, exposes, frontend pins", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.price).toBeNull(); expect(r.close_pass).toBe(true);
    const check = r.checks.find((c: any) => c.name === "revenue_all_bucket_actual_shares_reverified");
    expect(check?.pass).toBe(true);
    expect(r.actual_shares_of_platform_net).toEqual({
      running_costs: 0.4, development_token: 0.3, survival_reserve: 0.2,
      owner_living_small_share: 0.1, cashout: 0,
    });
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(client.validateMembershipClose(r)).toBe(r);
    const html = client.renderMembershipClose(r);
    expect(html).toContain("全桶实际份额复核");
    expect(html).toContain("运行40%");
    expect(html).toContain("候选非定版");
    // lying bucket share (sum still 1) rejected
    expect(() => client.validateMembershipClose({ ...r, actual_shares_of_platform_net: { ...r.actual_shares_of_platform_net, running_costs: 0.3, development_token: 0.4 } })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, actual_shares_of_platform_net: { ...r.actual_shares_of_platform_net, cashout: 0.1, owner_living_small_share: 0 } })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, shares_are_candidate_not_final: false })).toThrow();
    const { actual_shares_of_platform_net, ...rest } = r;
    expect(() => client.validateMembershipClose(rest)).toThrow();
    expect(() => client.validateMembershipClose({ ...r, checks: r.checks.filter((c: any) => c.name !== "revenue_all_bucket_actual_shares_reverified") })).toThrow();
  });
});
