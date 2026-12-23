import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Backend get/set_billing_country and quote derivation exist, but
// the cockpit had no user entry to fill the billing country, so
// every user stayed on the honest developed default. The package
// page must carry the setting form (prefilled from the same
// package_page payload), save through set_billing_country, and
// re-read package_page so the quote derives from the saved value.
// price stays null / purchasable false until payment opens.
describe("cockpit package page billing-country form", () => {
  it("renders a prefilled billing-country form", () => {
    const p: any = planPackagePage({ billing_country: "CN" });
    const html = client.renderPackagePage(p);
    expect(html).toContain('data-billing-country-input');
    expect(html).toContain('value="CN"');
    expect(html).toContain("保存账单国家");
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
  });

  it("absent billing country renders an empty form, not a guess", () => {
    const p: any = planPackagePage({});
    const html = client.renderPackagePage(p);
    expect(html).toContain('data-billing-country-input');
    expect(html).toContain('value=""');
  });

  it("saveBillingCountry posts set_billing_country normalised", async () => {
    const calls: any[] = [];
    const fetchFn = async (_url: string, init: any) => {
      calls.push(JSON.parse(init.body));
      return {
        json: async () => ({
          ok: true,
          result: {
            billing_country: "CN", source: "profile", applied: true,
            region_basis: "billing_country", price: null, purchasable: false,
          },
        }),
      };
    };
    const r = await client.saveBillingCountry(" cn ", fetchFn);
    expect(calls).toEqual([{
      column: "membership-switch", method: "set_billing_country", args: ["CN"],
    }]);
    expect(r.applied).toBe(true);
    expect(r.price).toBeNull();
  });

  it("garbage country refuses before any fetch; ghost purchasable rejected", async () => {
    let fetched = false;
    const fetchFn = async () => {
      fetched = true;
      return { json: async () => ({ ok: true, result: {
        billing_country: "CN", source: "profile", applied: true,
        region_basis: "billing_country", price: 100, purchasable: true,
      } }) };
    };
    await expect(client.saveBillingCountry("China", fetchFn)).rejects.toThrow();
    expect(fetched).toBe(false);
    await expect(client.saveBillingCountry("CN", fetchFn)).rejects.toThrow();
  });
});
