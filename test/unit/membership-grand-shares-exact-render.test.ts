import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("grand all-bucket shares exact keys + actual render (price=null)", () => {
  it("extra share keys rejected, render shows actual shares not hardcoded", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitCloseGrandAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.grand_pass).toBe(true);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    for (const bad of [
      { same_ledger_actual_shares: { ...r.same_ledger_actual_shares, ghost_bucket: 0 } },
      { renewal_ledger_actual_shares: { ...r.renewal_ledger_actual_shares, extra: 0.01 } },
    ]) expect(() => client.validateCockpitCloseGrandAcceptance({ ...r, ...bad })).toThrow();
    const tweaked = {
      ...r,
      same_ledger_actual_shares: { ...r.same_ledger_actual_shares, running_costs: 0.4001, development_token: 0.2999 },
      renewal_ledger_actual_shares: { ...r.renewal_ledger_actual_shares, running_costs: 0.4001, development_token: 0.2999 },
    };
    const html = client.renderCockpitCloseGrandAcceptance(tweaked);
    expect(html).toContain("运行40.01%");
    expect(html).toContain("开发29.99%");
  });
});
