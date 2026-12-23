import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Addon exact shape: backend spread (...a) + frontend field
// checks let ghost keys (sellable/free/discount, cta extras)
// ride silently — page could claim an addon is sellable/free
// while price=null. Pin exact keys both sides, render sku.
const ADDON_KEYS = ["sku","label_zh","description_zh","switch_kind","note_zh","eligibility_zh","extra_charge","included_in_tiers","configured_monthly_cents","price_zh","order_sku","price","purchasable","cta"];
describe("cockpit package page addon exact shape", () => {
  it("addons carry exact keys + rendered data-addon-sku", () => {
    const p: any = planPackagePage();
    for (const a of p.addons) {
      expect(Object.keys(a)).toEqual(ADDON_KEYS);
      expect(Object.keys(a.cta)).toEqual(["label_zh","disabled"]);
      expect(a.price).toBeNull();
      expect(a.purchasable).toBe(false);
    }
    const html = client.renderPackagePage(p);
    expect(html).toContain('data-addon-sku="virtual_shop"');
    expect(html).toContain('data-addon-sku="virtual_ads"');
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("ghost addon/cta keys fail closed", () => {
    for (const mutate of [
      (p: any) => { p.addons[0].sellable = 1; },
      (p: any) => { p.addons[0].free = true; },
      (p: any) => { p.addons[1].discount = 0.5; },
      (p: any) => { p.addons[0].cta.href = "/buy"; },
      (p: any) => { p.addons[1].cta.enabled = true; },
      (p: any) => { delete p.addons[0].extra_charge; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
});
