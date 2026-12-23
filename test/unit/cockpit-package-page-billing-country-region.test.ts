import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  adminSetPrice,
  defaultFlexiblePricing,
} from "../../src/lib/flexible-pricing-core";

// Package page quotes always used the developed coefficient:
// the handler never passed a region and the core only accepted
// a bare self-reported region_tier string. Region must derive
// from the user's billing country (payment country, never IP,
// anti-proxy) through the region-pricing single source;
// unknown/absent billing country honestly defaults to the
// developed tier and says classification is still needed.
// Price stays null / sellable 0 until payment opens.
const priced = () => {
  const r: any = adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true, actor: "owner", field: "tier:entry",
    price_cents: 1000, at: "2026-12-23T20:00:00+08:00",
    reason: "地区系数消费测",
  });
  expect(r.ok).toBe(true);
  return r.config;
};

describe("cockpit package page billing-country region", () => {
  it("billing country CN derives upper_middle coefficient quote", () => {
    const p: any = planPackagePage({ pricing: priced(), billing_country: "cn" });
    expect(p.region_tier).toBe("upper_middle");
    expect(p.region_basis).toBe("billing_country");
    expect(p.billing_country).toBe("CN");
    expect(p.region_needs_classification).toBe(false);
    // entry 1000 cents x upper_middle 0.6 = 600
    expect(p.cards[1].monthly_price_cents).toBe(600);
    const html = client.renderPackagePage(p);
    expect(html).toContain("中等偏上收入");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("billing country overrides a self-reported cheap region_tier", () => {
    const p: any = planPackagePage({
      pricing: priced(), billing_country: "US", region_tier: "low",
    });
    expect(p.region_tier).toBe("developed");
    expect(p.cards[1].monthly_price_cents).toBe(1000);
  });

  it("unknown or absent billing country honestly defaults developed", () => {
    for (const input of [{}, { billing_country: "ZZ" }, { billing_country: "x" }]) {
      const p: any = planPackagePage({ pricing: priced(), ...input });
      expect(p.region_tier).toBe("developed");
      expect(p.region_needs_classification).toBe(true);
      expect(p.cards[1].monthly_price_cents).toBe(1000);
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
    }
  });
});
