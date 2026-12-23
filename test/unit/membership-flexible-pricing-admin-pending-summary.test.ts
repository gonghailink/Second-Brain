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
const AT = "2026-12-23T19:20:00+08:00";

function harness(stored: FlexiblePricingConfig | null) {
  const deps: FlexiblePricingAdminDeps = {
    loadConfig: async () => stored,
    saveConfig: async () => {},
    now: () => AT,
  };
  return deps;
}
const get = () =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`);

describe("灵活定价后台待定摘要单源 (price=null未开售)", () => {
  it("三档全定价但季/半年时效与数据包待定: 摘要具名待定, 不读作可开售", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [
        { field: "tier:entry", price_cents: 1000 },
        { field: "tier:medium", price_cents: 2000 },
        { field: "tier:advanced", price_cents: 3000 },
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
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.priced_tier_count).toBe(3);
    expect(b.pending_tier_count).toBe(0);
    expect(b.priced_pack_count).toBe(1);
    expect(b.pending_pack_count).toBe(1);
    expect(b.pending_term_count).toBe(2);
    expect(b.pending_zh).toContain("三个月付");
    expect(b.pending_zh).toContain("半年付");
    expect(b.pending_zh).toContain("energy");
    expect(b.summary_zh).toContain("已定价3档");
    expect(b.summary_zh).toContain("时效待定2项");
    expect(b.summary_zh).toContain("未开售");
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });

  it("默认面: 待定具名三档+两时效, 无数据包不编待定包", async () => {
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(null));
    const b: any = await r.json();
    expect(b.priced_tier_count).toBe(0);
    expect(b.pending_tier_count).toBe(3);
    expect(b.pending_pack_count).toBe(0);
    expect(b.pending_term_count).toBe(2);
    expect(b.pending_zh).toContain("入门档");
    expect(b.pending_zh).toContain("中级档");
    expect(b.pending_zh).toContain("高级档");
    expect(b.summary_zh).toContain("价格待定");
    expect(b.summary_zh).toContain("时效待定2项");
  });
});
