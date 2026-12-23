import { describe, expect, it } from "vitest";
import { planRegionPricing, REGION_PRICING_TIERS } from "../../src/lib/region-pricing-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-region-pricing.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("region pricing tiers (income-level, price=null)", () => {
  it("developed baseline coefficient 1, lower income tiers step down, all price null", () => {
    const r = planRegionPricing({ country: "us" }) as any;
    expect(r.ok).toBe(true);
    expect(r.country).toBe("US");
    expect(r.selected_tier).toBe("developed");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.state).toBe("price_pending");
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["developed", "upper_middle", "lower_middle", "low"]);
    expect(r.tiers[0].relative_coefficient).toBe(1);
    for (let i = 1; i < r.tiers.length; i++)
      expect(r.tiers[i].relative_coefficient).toBeLessThan(r.tiers[i - 1].relative_coefficient);
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
    expect(REGION_PRICING_TIERS).toHaveLength(4);
  });

  it("classifies by income level; unknown country never guessed, junk rejected", () => {
    expect((planRegionPricing({ country: "CN" }) as any).selected_tier).toBe("upper_middle");
    expect((planRegionPricing({ country: "IN" }) as any).selected_tier).toBe("lower_middle");
    const unknown = planRegionPricing({ country: "ZZ" }) as any;
    expect(unknown.ok).toBe(true);
    expect(unknown.selected_tier).toBeNull();
    expect(unknown.needs_classification).toBe(true);
    expect(unknown.price).toBeNull();
    for (const bad of ["", "USA", "U1", 42, null, undefined])
      expect((planRegionPricing({ country: bad }) as any).ok).toBe(false);
  });

  it("backend face whitelisted, anti-arbitrage basis billing country not IP alone", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("region_pricing");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.region_pricing("DE", { session: member })) as any;
    expect(r.selected_tier).toBe("developed");
    expect(r.region_basis).toBe("billing_country");
    expect(r.ip_alone_sufficient).toBe(false);
    expect(r.price).toBeNull();
  });

  it("frontend validates payload fail-closed and renders 价格待定 tiers", () => {
    const r = planRegionPricing({ country: "BR" }) as any;
    const html = client.renderRegionPricing(r);
    expect(html).toContain("地区定价");
    expect(html).toContain("价格待定");
    expect(html).toContain("发达国家");
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, tiers: r.tiers.slice(0, 3) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i ? t : { ...t, price: 1 }) },
      null,
    ]) expect(() => client.validateRegionPricing(bad)).toThrow("bad_region_pricing_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-region-pricing"');
    expect(page).toContain('<script src="js/membership-region-pricing.js" defer></script>');
  });
});
