import { describe, expect, it } from "vitest";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("same-ledger all-bucket actual shares at total 同账全桶份额总核 (price=null)", () => {
  it("exposes five actual shares both books, candidate not final", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.checks.find((c: any) => c.name === "same_ledger_all_bucket_actual_shares_total")?.pass).toBe(true);
    for (const key of ["same_ledger_actual_shares", "renewal_ledger_actual_shares"]) {
      const s = r[key];
      expect(s.running_costs).toBeCloseTo(0.4, 6);
      expect(s.development_token).toBeCloseTo(0.3, 6);
      expect(s.survival_reserve).toBeCloseTo(0.2, 6);
      expect(s.owner_living_small_share).toBeCloseTo(0.1, 6);
      expect(s.cashout).toBe(0);
      expect(s.running_costs + s.development_token + s.survival_reserve + s.owner_living_small_share + s.cashout).toBeCloseTo(1, 6);
    }
    expect(r.same_ledger_actual_shares).toEqual(r.renewal_ledger_actual_shares);
    expect(r.shares_are_candidate_not_final).toBe(true);
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0); expect(r.deployed).toBe(false);
  });
  it("frontend exact-pins all-bucket shares, zh render, bad shares rejected", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    const html = client.renderMothershipTotalAcceptance(r);
    expect(html).toContain("同账全桶实际份额总核");
    expect(html).toContain("运行40%");
    expect(html).toContain("开发30%");
    expect(html).toContain("储备20%");
    expect(html).toContain("店主10%");
    expect(html).toContain("套现0%");
    expect(html).not.toContain("same_ledger_all_bucket_actual_shares_total");
    const drift = { ...r.same_ledger_actual_shares, running_costs: 0.34, development_token: 0.36 };
    for (const bad of [
      { same_ledger_actual_shares: drift },
      { same_ledger_actual_shares: null },
      { renewal_ledger_actual_shares: { ...r.renewal_ledger_actual_shares, cashout: 0.05 } },
      { renewal_ledger_actual_shares: undefined },
    ]) expect(() => client.validateMothershipTotalAcceptance({ ...r, ...bad })).toThrow();
  });
});
