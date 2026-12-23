import { describe, expect, it } from "vitest";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
import { planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
// @ts-ignore frontend CJS
import feTrue from "../../public/js/membership-revenue-true-close.js";
// @ts-ignore frontend CJS
import feSame from "../../public/js/membership-revenue-same-ledger.js";
// @ts-ignore frontend CJS
import feRenewal from "../../public/js/membership-revenue-renewal-ledger.js";

// Backend three faces expose direct_only_no_agent_split /
// platform_share_of_agent_pct (1fa20347); frontends must not
// render ghost splits or fake pct, and must say so in Chinese.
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
  { name: "true-close", plan: planRevenueTrueClose, fe: feTrue, validate: "validateRevenueTrueClose", render: "renderRevenueTrueClose" },
  { name: "same-ledger", plan: planRevenueSameLedger, fe: feSame, validate: "validateRevenueSameLedger", render: "renderRevenueSameLedger" },
  { name: "renewal-ledger", plan: planRevenueRenewalLedger, fe: feRenewal, validate: "validateRevenueRenewalLedger", render: "renderRevenueRenewalLedger" },
] as const;

describe("direct-only three faces frontend", () => {
  for (const f of faces) {
    it(`${f.name}: canonical agent payload passes, direct payload passes and renders Chinese`, () => {
      const p: any = f.plan();
      expect(p.derived_allocation.direct_only_no_agent_split).toBe(false);
      expect(p.derived_allocation.platform_share_of_agent_pct).toBe(65);
      expect(() => (f.fe as any)[f.validate](p)).not.toThrow();
      expect((f.fe as any)[f.render](p)).toContain("平台占代理65%");
      const direct = directize(p);
      expect(() => (f.fe as any)[f.validate](direct)).not.toThrow();
      const html = (f.fe as any)[f.render](direct);
      expect(html).toContain("无代理渠道时不分成");
      expect(html).not.toContain("平台占代理");
    });
    it(`${f.name}: ghost split / fake pct / lying flag rejected`, () => {
      const p: any = f.plan();
      const direct = directize(p);
      const ghost = { ...direct, derived_allocation: { ...direct.derived_allocation, agent_share_units: 1 } };
      expect(() => (f.fe as any)[f.validate](ghost)).toThrow();
      const fakePct = { ...direct, derived_allocation: { ...direct.derived_allocation, platform_share_of_agent_pct: 65 } };
      expect(() => (f.fe as any)[f.validate](fakePct)).toThrow();
      const lying = { ...p, derived_allocation: { ...p.derived_allocation, direct_only_no_agent_split: true } };
      expect(() => (f.fe as any)[f.validate](lying)).toThrow();
      const nullPct = { ...p, derived_allocation: { ...p.derived_allocation, platform_share_of_agent_pct: null } };
      expect(() => (f.fe as any)[f.validate](nullPct)).toThrow();
      const d = { ...p.derived_allocation };
      const hundred = { ...p, derived_allocation: { ...d, platform_from_agent_units: d.agent_channel_recognized_units, agent_share_units: 0, platform_net_units: d.recognized_units, running_cost_units: d.recognized_units * 0.4, development_units: d.recognized_units * 0.3, survival_reserve_units: d.recognized_units * 0.2, owner_living_units: d.recognized_units * 0.1, platform_share_of_agent_pct: 100 } };
      expect(() => (f.fe as any)[f.validate](hundred)).toThrow();
    });
  }
});
