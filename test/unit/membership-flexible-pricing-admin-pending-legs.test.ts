import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import {
  adminSetPrices,
  defaultFlexiblePricing,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const AT = "2026-12-23T19:35:00+08:00";

function harness(stored: FlexiblePricingConfig | null): FlexiblePricingAdminDeps {
  return {
    loadConfig: async () => stored,
    saveConfig: async () => {},
    now: () => AT,
  };
}
const get = () =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`);

describe("灵活定价后台待定腿机器名单单源 (price=null未开售)", () => {
  it("默认面: 待定三档+两时效具名机器名单, 与计数/中文同源", async () => {
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.pending_tiers).toEqual(["entry", "medium", "advanced"]);
    expect(b.pending_terms).toEqual(["quarterly", "semiannual"]);
    expect(b.pending_packs).toEqual([]);
    expect(b.pending_legs).toEqual([
      "tier:entry", "tier:medium", "tier:advanced",
      "term:quarterly", "term:semiannual",
      "addon:virtual_shop", "addon:virtual_ads",
    ]);
    expect(b.pending_leg_count).toBe(7);
    expect(b.pending_leg_count).toBe(
      b.pending_tier_count + b.pending_term_count + b.pending_pack_count + b.pending_addon_count,
    );
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });

  it("部分定价+包改回待定: 名单只剩真待定腿, 已定价不混入", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [
        { field: "tier:entry", price_cents: 1000 },
        { field: "tier:medium", price_cents: 2000 },
        { field: "tier:advanced", price_cents: 3000 },
        { field: "term:quarterly_months_paid", price_cents: 2.85 },
        { field: "term:semiannual_months_paid", price_cents: 5.4 },
        { field: "pack:trade", price_cents: 500 },
        { field: "pack:energy", price_cents: 600 },
      ],
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r1 = adminSetPrices(r0.config, {
      actor_is_admin: true, actor: "owner", at: AT, reason: "能源包改回待定",
      changes: [{ field: "pack:energy", price_cents: null }],
    });
    if (!r1.ok) throw new Error(r1.reason);
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(r1.config));
    const b: any = await r.json();
    expect(b.pending_tiers).toEqual([]);
    expect(b.pending_terms).toEqual([]);
    expect(b.pending_packs).toEqual(["energy"]);
    expect(b.pending_legs).toEqual(["pack:energy", "addon:virtual_shop", "addon:virtual_ads"]);
    expect(b.pending_leg_count).toBe(3);
    expect(b.pending_zh).toContain("energy");
  });

  it("全定价: 待定名单诚实空, 不编待定腿", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "全定价",
      changes: [
        { field: "tier:entry", price_cents: 1000 },
        { field: "tier:medium", price_cents: 2000 },
        { field: "tier:advanced", price_cents: 3000 },
        { field: "term:quarterly_months_paid", price_cents: 2.85 },
        { field: "term:semiannual_months_paid", price_cents: 5.4 },
        { field: "addon:virtual_shop", price_cents: 2000 },
        { field: "addon:virtual_ads", price_cents: 1000 },
      ],
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(r0.config));
    const b: any = await r.json();
    expect(b.pending_legs).toEqual([]);
    expect(b.pending_leg_count).toBe(0);
    expect(b.pending_zh).toBe("");
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });
});
