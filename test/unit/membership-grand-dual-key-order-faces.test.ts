import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import totalClient from "../../public/js/mothership-total-acceptance.js";
// @ts-expect-error plain JS client
import closeClient from "../../public/js/membership-close.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const reversed = (o: any) => Object.fromEntries(Object.entries(o).reverse());
describe("dual-book shares exact key order on total/close faces 双账份额键序精确 (price=null)", () => {
  it("mothership total rejects reordered dual actual shares, accepts canonical", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.total_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(() => totalClient.validateMothershipTotalAcceptance(r)).not.toThrow();
    expect(() => totalClient.validateMothershipTotalAcceptance({ ...r, same_ledger_actual_shares: reversed(r.same_ledger_actual_shares) })).toThrow();
    expect(() => totalClient.validateMothershipTotalAcceptance({ ...r, renewal_ledger_actual_shares: reversed(r.renewal_ledger_actual_shares) })).toThrow();
  });
  it("membership close rejects reordered/ghost actual shares, accepts canonical", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.close_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(() => closeClient.validateMembershipClose(r)).not.toThrow();
    expect(() => closeClient.validateMembershipClose({ ...r, actual_shares_of_platform_net: reversed(r.actual_shares_of_platform_net) })).toThrow();
    expect(() => closeClient.validateMembershipClose({ ...r, actual_shares_of_platform_net: { ...r.actual_shares_of_platform_net, ghost_bucket: 0 } })).toThrow();
    expect(() => closeClient.validateMembershipClose({ ...r, actual_shares_of_platform_net: [0.4, 0.3, 0.2, 0.1, 0] })).toThrow();
  });
});
