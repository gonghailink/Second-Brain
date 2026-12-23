import { describe, expect, it } from "vitest";
import { planPackageCopyAcceptance, evaluatePackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackagePage } from "../../src/lib/package-page-core";
import { planTierPricingTable } from "../../src/lib/tier-pricing-table-core";
import { planTierAccess } from "../../src/lib/tier-access-core";

describe("membership package copy acceptance 套餐文案验收", () => {
  it("card copy truthfully matches tier rules, price=null", () => {
    const r = planPackageCopyAcceptance();
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.checks).toHaveLength(10);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false);
  });
  it("checklist lying about data interface fails", () => {
    const page: any = planPackagePage();
    page.cards[0].checklist.find((x: any) => x.key === "data_interface").included = true;
    const r = evaluatePackageCopyAcceptance(page, planTierPricingTable(), planTierAccess());
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "checklist_truth_vs_table")?.pass).toBe(false);
  });
  it("addon bundled into tier / final-price claim fails", () => {
    const table: any = planTierPricingTable();
    table.addons[0].included_in_tiers = ["advanced"];
    table.tiers[1].anchor_is_final_price = true;
    const r = evaluatePackageCopyAcceptance(planPackagePage(), table, planTierAccess());
    expect(r.aligned).toBe(false);
  });
  it("garbage input throws", () => {
    expect(() => evaluatePackageCopyAcceptance(null, null, null)).toThrow();
  });
});
