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
const AT = "2026-12-23T19:39:00+08:00";

function harness(stored: FlexiblePricingConfig | null): FlexiblePricingAdminDeps {
  return {
    loadConfig: async () => stored,
    saveConfig: async () => {},
    now: () => AT,
  };
}
const get = () =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`);

describe("灵活定价后台已定价腿机器名单单源 (price=null未开售)", () => {
  it("默认面: 已定价只有月付/年付时效, 与待定互补对账", async () => {
    const r = await handleFlexiblePricingAdminRoute(get(), admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.priced_tiers).toEqual([]);
    expect(b.priced_terms).toEqual(["monthly", "annual"]);
    expect(b.priced_packs).toEqual([]);
    expect(b.priced_legs).toEqual(["term:monthly", "term:annual"]);
    expect(b.priced_leg_count).toBe(2);
    expect(b.priced_leg_count + b.pending_leg_count).toBe(7);
    expect(b.priced_zh).toContain("月付");
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
  });

  it("部分定价+包改回待定: 已定价名单只含真定价腿, 待定不混入", async () => {
    const r0 = adminSetPrices(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", at: AT, reason: "首定价",
      changes: [
        { field: "tier:entry", price_cents: 1000 },
        { field: "tier:medium", price_cents: 2000 },
        { field: "term:quarterly_months_paid", price_cents: 2.85 },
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
    expect(b.priced_tiers).toEqual(["entry", "medium"]);
    expect(b.priced_terms).toEqual(["monthly", "quarterly", "annual"]);
    expect(b.priced_packs).toEqual(["trade"]);
    expect(b.priced_legs).toEqual([
      "tier:entry", "tier:medium",
      "term:monthly", "term:quarterly", "term:annual",
      "pack:trade",
    ]);
    expect(b.priced_leg_count).toBe(b.priced_legs.length);
    expect(b.priced_legs).not.toContain("pack:energy");
    expect(b.priced_zh).toContain("入门档");
    expect(b.priced_zh).not.toContain("energy");
  });

  it("预览面同带已定价名单: 试算后名单随试算, 未保存", async () => {
    const req = new Request(
      `https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`,
      {
        method: "POST",
        body: JSON.stringify({
          field: "tier:entry", value: 1000, reason: "预览入门价",
          preview: true,
        }),
      },
    );
    const r = await handleFlexiblePricingAdminRoute(req, admin, harness(null));
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview).toBe(true);
    expect(b.saved).toBe(false);
    expect(b.priced_tiers).toEqual(["entry"]);
    expect(b.priced_legs).toContain("tier:entry");
    expect(b.pending_legs).not.toContain("tier:entry");
  });
});
