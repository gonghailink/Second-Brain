import { describe, expect, it } from "vitest";
import { planRevenueTrueClose } from "../../src/lib/revenue-true-close-core";
import { planRevenueSameLedger } from "../../src/lib/revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "../../src/lib/revenue-renewal-ledger-core";
// @ts-ignore frontend CJS
import feTrue from "../../public/js/membership-revenue-true-close.js";
// @ts-ignore frontend CJS
import feSame from "../../public/js/membership-revenue-same-ledger.js";
// @ts-ignore frontend CJS
import feRen from "../../public/js/membership-revenue-renewal-ledger.js";

const faces = [
  { plan: planRevenueTrueClose, validate: feTrue.validateRevenueTrueClose, render: feTrue.renderRevenueTrueClose },
  { plan: planRevenueSameLedger, validate: feSame.validateRevenueSameLedger, render: feSame.renderRevenueSameLedger },
  { plan: planRevenueRenewalLedger, validate: feRen.validateRevenueRenewalLedger, render: feRen.renderRevenueRenewalLedger },
];

describe("owner last smallest on derived three faces", () => {
  it("backend exposes cap + truthful marker, frontend pins both", () => {
    for (const f of faces) {
      const p = f.plan() as any;
      const d = p.derived_allocation;
      expect(p.price).toBeNull();
      expect(d.owner_share_max).toBe(0.2);
      expect(d.owner_last_smallest).toBe(true);
      expect(d.owner_living_units).toBeLessThan(d.survival_reserve_units);
      expect(d.owner_living_units).toBeLessThanOrEqual(d.development_units);
      expect(d.owner_living_units).toBeLessThanOrEqual(d.running_cost_units);
      expect(d.owner_living_units).toBeLessThanOrEqual(d.platform_net_units * 0.2 + 1e-9);
      expect(f.validate(p)).toBe(p);
      expect(f.render(p)).toContain("店主份额不超过20%且最小最后");
      expect(() => f.validate({ ...p, derived_allocation: { ...d, owner_share_max: 0.5 } })).toThrow();
      expect(() => f.validate({ ...p, derived_allocation: { ...d, owner_last_smallest: false } })).toThrow();
      const { owner_share_max, ...rest } = d;
      expect(() => f.validate({ ...p, derived_allocation: rest })).toThrow();
    }
  });
  it("frontend rejects owner bucket swapped above reserve even with marker true", () => {
    for (const f of faces) {
      const p = f.plan() as any;
      const d = p.derived_allocation;
      const swapped = { ...p, derived_allocation: { ...d,
        owner_living_units: d.survival_reserve_units,
        survival_reserve_units: d.owner_living_units } };
      expect(() => f.validate(swapped)).toThrow();
    }
  });
});
