import { describe, expect, it } from "vitest";
import { planPriceAnchor } from "../../src/lib/price-anchor-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-price-anchor.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("developed-country $20-30 price anchor (price=null)", () => {
  it("developed baseline anchor band is USD 20-30/month, candidate only", () => {
    const r = planPriceAnchor() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.state).toBe("price_pending");
    expect(r.currency).toBe("USD");
    expect(r.baseline_tier).toBe("developed");
    expect(r.anchor_band_usd_monthly).toEqual({ low: 20, high: 30, mid: 25 });
    expect(r.anchor_is_final_price).toBe(false);
    expect(r.region_basis).toBe("billing_country");
    expect(r.ip_alone_sufficient).toBe(false);
  });

  it("lower income tiers step down from the anchor by region coefficient", () => {
    const r = planPriceAnchor() as any;
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["developed", "upper_middle", "lower_middle", "low"]);
    expect(r.tiers[0].candidate_band_usd_monthly).toEqual({ low: 20, high: 30 });
    expect(r.tiers[1].candidate_band_usd_monthly).toEqual({ low: 12, high: 18 });
    expect(r.tiers[3].candidate_band_usd_monthly).toEqual({ low: 4, high: 6 });
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
    // annual anchor: pay 10 get 12 on the developed band
    expect(r.annual_anchor_usd).toEqual({ anchor_low: 240, anchor_high: 360, candidate_low: 200, candidate_high: 300, saving_low: 40, saving_high: 60 });
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("price_anchor");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.price_anchor({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.anchor_band_usd_monthly.low).toBe(20);
  });

  it("frontend validates fail-closed and renders anchor band with 价格待定", () => {
    const r = planPriceAnchor() as any;
    const html = client.renderPriceAnchor(r);
    expect(html).toContain("20");
    expect(html).toContain("30");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, anchor_band_usd_monthly: { low: 5, high: 9, mid: 7 } },
      { ...r, tiers: r.tiers.slice(0, 2) },
      null,
    ]) expect(() => client.validatePriceAnchor(bad)).toThrow("bad_price_anchor_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-price-anchor"');
    expect(page).toContain('<script src="js/membership-price-anchor.js" defer></script>');
  });
});

describe("advanced $50-60 price anchor (price=null)", () => {
  it("advanced band is USD 50-60/month candidate only, above basic", () => {
    const r = planPriceAnchor() as any;
    expect(r.advanced_anchor_band_usd_monthly).toEqual({ low: 50, high: 60, mid: 55 });
    expect(r.advanced_anchor_band_usd_monthly.low).toBeGreaterThan(r.anchor_band_usd_monthly.high);
    expect(r.advanced_includes).toContain("data_interface");
    expect(r.advanced_includes).toContain("iot");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("advanced tiers step down by region coefficient, annual pay10get12", () => {
    const r = planPriceAnchor() as any;
    expect(r.advanced_tiers.map((t: any) => t.candidate_band_usd_monthly)).toEqual([
      { low: 50, high: 60 }, { low: 30, high: 36 }, { low: 17.5, high: 21 }, { low: 10, high: 12 },
    ]);
    for (const t of r.advanced_tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
    expect(r.advanced_annual_anchor_usd).toEqual({ anchor_low: 600, anchor_high: 720, candidate_low: 500, candidate_high: 600, saving_low: 100, saving_high: 120 });
  });
  it("frontend validates advanced band fail-closed and renders it", () => {
    const r = planPriceAnchor() as any;
    const html = client.renderPriceAnchor(r);
    expect(html).toContain("高级");
    expect(html).toContain("50");
    expect(html).toContain("60");
    for (const bad of [
      { ...r, advanced_anchor_band_usd_monthly: { low: 20, high: 30, mid: 25 } },
      { ...r, advanced_tiers: r.advanced_tiers.slice(0, 2) },
      { ...r, advanced_tiers: r.advanced_tiers.map((t: any) => ({ ...t, purchasable: true })) },
    ]) expect(() => client.validatePriceAnchor(bad)).toThrow("bad_price_anchor_response");
  });
});
