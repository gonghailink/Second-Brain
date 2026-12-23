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

describe("owner actual share on derived three faces", () => {
  it("backend exposes actual share of platform net, frontend pins and renders it", () => {
    for (const f of faces) {
      const p = f.plan() as any;
      const d = p.derived_allocation;
      expect(p.price).toBeNull();
      expect(d.owner_share_of_platform_net).toBe(0.1);
      expect(Math.abs(d.owner_share_of_platform_net - d.owner_living_units / d.platform_net_units)).toBeLessThan(1e-4);
      expect(d.owner_share_of_platform_net).toBeLessThanOrEqual(d.owner_share_max);
      expect(f.validate(p)).toBe(p);
      expect(f.render(p)).toContain("店主实际占平台净10%");
      // lying share (under cap but not actual) rejected
      expect(() => f.validate({ ...p, derived_allocation: { ...d, owner_share_of_platform_net: 0.19 } })).toThrow();
      expect(() => f.validate({ ...p, derived_allocation: { ...d, owner_share_of_platform_net: 0 } })).toThrow();
      const { owner_share_of_platform_net, ...rest } = d;
      expect(() => f.validate({ ...p, derived_allocation: rest })).toThrow();
    }
  });
});
