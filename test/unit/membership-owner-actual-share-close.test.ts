import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("owner actual share reverified at membership close", () => {
  it("close re-verifies derived owner share, exposes it, frontend pins and renders", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.price).toBeNull(); expect(r.close_pass).toBe(true);
    const check = r.checks.find((c: any) => c.name === "revenue_owner_actual_share_reverified");
    expect(check?.pass).toBe(true);
    expect(r.owner_share_of_platform_net).toBe(0.1);
    expect(r.owner_share_max).toBe(0.2);
    expect(r.owner_share_of_platform_net).toBeLessThanOrEqual(r.owner_share_max);
    expect(client.validateMembershipClose(r)).toBe(r);
    expect(client.renderMembershipClose(r)).toContain("店主实际占平台净10%");
    expect(client.renderMembershipClose(r)).toContain("店主实际份额复核");
    // lying actual share (under cap, not actual) rejected
    expect(() => client.validateMembershipClose({ ...r, owner_share_of_platform_net: 0.19 })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, owner_share_of_platform_net: 0 })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, owner_share_max: 0.5 })).toThrow();
    const { owner_share_of_platform_net, ...rest } = r;
    expect(() => client.validateMembershipClose(rest)).toThrow();
    // dropping the new check rejected even with 16 checks left
    expect(() => client.validateMembershipClose({ ...r, checks: r.checks.filter((c: any) => c.name !== "revenue_owner_actual_share_reverified") })).toThrow();
  });
});
