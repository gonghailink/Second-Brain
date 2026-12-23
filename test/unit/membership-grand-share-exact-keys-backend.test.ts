import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("grand share exact keys backend+summary (price=null)", () => {
  it("ghost share bucket fails grand check; summary extra key rejected", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    expect(() => client.validateCockpitCloseGrandAcceptance({
      ...r, owner_share_summary: { ...r.owner_share_summary, ghost: 0 },
    })).toThrow();
    // Backend: poison one book's derived shares with a ghost bucket via backend stub
    const orig = b.membershipRevenueSameLedgerMonthly;
    if (typeof orig === "function") {
      const poisoned = { ...b, membershipRevenueSameLedgerMonthly: (...a: any[]) => {
        const out = orig(...a);
        const d = out?.derived_allocation ?? out?.result?.derived_allocation;
        if (d?.actual_shares_of_platform_net) d.actual_shares_of_platform_net = { ...d.actual_shares_of_platform_net, ghost_bucket: 0 };
        return out;
      }};
      const r2 = evaluateCockpitCloseGrandAcceptance(poisoned, { today: "2026-12-23" }) as any;
      const check = r2.checks.find((c: any) => c.name === "revenue_all_bucket_actual_shares_grand_direct");
      expect(check?.pass).toBe(false);
    }
  });
});
