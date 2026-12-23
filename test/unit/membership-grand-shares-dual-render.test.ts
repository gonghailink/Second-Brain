import { describe, expect, it } from "vitest";
import { evaluateCockpitCloseGrandAcceptance } from "../../src/lib/cockpit-close-grand-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-close-grand-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("grand shares dual-book exact render (price=null)", () => {
  it("renders renewal shares and rejects within-tolerance book drift", () => {
    const r = evaluateCockpitCloseGrandAcceptance(buildCockpitBackends(fakeEnv()) as any, { today: "2026-12-23" }) as any;
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
    const html = client.renderCockpitCloseGrandAcceptance(r);
    expect(html).toContain("续费全桶实际份额");
    expect(html).toContain("运行40%");
    const drift = { ...r, renewal_ledger_actual_shares: { ...r.renewal_ledger_actual_shares, running_costs: 0.4001, development_token: 0.2999 } };
    expect(() => client.validateCockpitCloseGrandAcceptance(drift)).toThrow();
  });
});
