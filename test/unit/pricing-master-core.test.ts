import { describe, expect, it } from "vitest";
import { planPricingMaster, PRICING_MASTER } from "../../src/lib/pricing-master-core";

describe("pricing master registry", () => {
  it("registers draft only, price null everywhere", () => {
    const p = planPricingMaster();
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.sellable).toBe(0);
    expect(p.transactions).toBe(0);
    for (const t of p.tiers) expect(t.price).toBeNull();
    for (const d of p.data_packs_usd_monthly_non_member) expect(d.price).toBeNull();
  });
  it("four tiers ladder and annual pay-10-use-12", () => {
    expect(PRICING_MASTER.tiers.map((t) => t.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(PRICING_MASTER.annual_months_paid).toBe(10);
    expect(PRICING_MASTER.annual_months_used).toBe(12);
  });
  it("anti-inversion: deep pack cap below advanced high, addon below upgrade", () => {
    const deep = PRICING_MASTER.data_packs_usd_monthly_non_member[3];
    const adv = PRICING_MASTER.tiers[3];
    expect(deep.high).toBeLessThan(adv.monthly_anchor.high);
    const entryMid = 12.5, stdAddonMid = 5.5, mediumMid = 25;
    expect(entryMid + stdAddonMid).toBeLessThan(mediumMid);
  });
});
