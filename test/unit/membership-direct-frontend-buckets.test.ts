import { describe, expect, it } from "vitest";
import { planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
// @ts-ignore frontend CJS
import feSame from "../../public/js/membership-revenue-same-ledger.js";
// @ts-ignore frontend CJS
import feRenewal from "../../public/js/membership-revenue-renewal-ledger.js";

// Same/renewal frontends pin the agent split (e3fbfaab) but not the
// allocation buckets or derived-vs-totals reconciliation: in direct
// mode buckets could allocate deferred/refunded money beyond
// recognized and still render "平台全额".
function directize(p: any) {
  const d = { ...p.derived_allocation };
  const R = d.recognized_units;
  d.agent_channel_recognized_units = 0;
  d.platform_from_agent_units = 0;
  d.agent_share_units = 0;
  d.platform_net_units = R;
  d.running_cost_units = R * 0.4;
  d.development_units = R * 0.3;
  d.survival_reserve_units = R * 0.2;
  d.owner_living_units = R * 0.1;
  d.direct_only_no_agent_split = true;
  d.platform_share_of_agent_pct = null;
  return { ...p, derived_allocation: d };
}
const faces = [
  { name: "same-ledger", plan: planRevenueSameLedger, fe: feSame, validate: "validateRevenueSameLedger", render: "renderRevenueSameLedger" },
  { name: "renewal-ledger", plan: planRevenueRenewalLedger, fe: feRenewal, validate: "validateRevenueRenewalLedger", render: "renderRevenueRenewalLedger" },
] as const;

describe("direct frontend buckets pinned to platform net and totals", () => {
  for (const f of faces) {
    it(`${f.name}: canonical and direct payloads pass, render candidate shares`, () => {
      const p: any = f.plan();
      expect(() => (f.fe as any)[f.validate](p)).not.toThrow();
      const direct = directize(p);
      expect(() => (f.fe as any)[f.validate](direct)).not.toThrow();
      expect((f.fe as any)[f.render](direct)).toContain("运行40%");
    });
    it(`${f.name}: bucket over-allocation / share swap / deferred allocated rejected`, () => {
      const direct = directize(f.plan() as any);
      const d = direct.derived_allocation;
      const over = { ...direct, derived_allocation: { ...d, running_cost_units: d.running_cost_units + 10 } };
      expect(() => (f.fe as any)[f.validate](over)).toThrow();
      const swap = { ...direct, derived_allocation: { ...d, running_cost_units: d.owner_living_units, owner_living_units: d.running_cost_units } };
      expect(() => (f.fe as any)[f.validate](swap)).toThrow();
      const deferred = { ...direct, derived_allocation: { ...d, deferred_reserved_units: 5 } };
      expect(() => (f.fe as any)[f.validate](deferred)).toThrow();
      const negative = { ...direct, derived_allocation: { ...d, development_units: -1, running_cost_units: d.running_cost_units + d.development_units + 1 } };
      expect(() => (f.fe as any)[f.validate](negative)).toThrow();
    });
    it(`${f.name}: derived recognized/refunded drifting from totals rejected`, () => {
      const direct = directize(f.plan() as any);
      const d = direct.derived_allocation;
      const drift = { ...direct, derived_allocation: { ...d, recognized_units: d.recognized_units + 10, platform_net_units: d.platform_net_units + 10, running_cost_units: (d.platform_net_units + 10) * 0.4, development_units: (d.platform_net_units + 10) * 0.3, survival_reserve_units: (d.platform_net_units + 10) * 0.2, owner_living_units: (d.platform_net_units + 10) * 0.1 } };
      expect(() => (f.fe as any)[f.validate](drift)).toThrow();
      const refundDrift = { ...direct, derived_allocation: { ...d, refunded_units: d.refunded_units + 1 } };
      expect(() => (f.fe as any)[f.validate](refundDrift)).toThrow();
    });
  }
});
