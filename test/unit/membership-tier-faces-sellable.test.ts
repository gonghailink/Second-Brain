import { describe, expect, it } from "vitest";
import { planTierAccess } from "../../src/lib/tier-access-core";
import { planPackageDetails } from "../../src/lib/package-details-core";
import { planTierPricingTable } from "../../src/lib/tier-pricing-table-core";

describe("会员档位三面 sellable 硬闸", () => {
  it("三面顶层与逐行全带 sellable=0 price=null purchasable=false", () => {
    const a = planTierAccess({ iot_connect: true }) as any;
    expect([a.sellable, a.price, a.purchasable]).toEqual([0, null, false]);
    for (const t of a.tiers) expect([t.sellable, t.price, t.purchasable]).toEqual([0, null, false]);
    expect(a.current.sellable).toBe(0);
    const d = planPackageDetails() as any;
    expect([d.sellable, d.price, d.purchasable]).toEqual([0, null, false]);
    const p = planTierPricingTable() as any;
    expect([p.sellable, p.price, p.purchasable]).toEqual([0, null, false]);
    for (const row of [...p.tiers, ...p.billing_terms, ...p.addons])
      expect([row.sellable, row.price, row.purchasable]).toEqual([0, null, false]);
    expect(JSON.stringify([a, d, p])).not.toContain("\uFFFD");
  });
});
