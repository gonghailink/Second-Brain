import { describe, it, expect } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing, adminSetPrice } from "../../src/lib/flexible-pricing-core";

function pricedConfig() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:entry", 1200], ["tier:medium", 2500], ["tier:advanced", 5500], ["pack:trade", 500]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "admin", field, price_cents: v, at: "2026-12-23T16:30:00+08:00", reason: "test" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}
const renewBase = (c: ReturnType<typeof pricedConfig>) => ({
  event: "renew" as const, userId: "usr-abc123", currentTier: "medium", targetTier: "medium",
  paymentVerified: true, orderRef: "ord-r1", config: c,
  term: "monthly" as const, region_tier: "developed", data_packs: [] as string[],
  quote_config_version: c.version,
});
const monthlyBasket = { locked_term: "monthly" as const, locked_region_tier: "developed", locked_data_packs: [] as string[] };

describe("续费锁价绑篮子 (price=null未开售)", () => {
  it("月付锁价套年付被拒, 不拿一个月锁价买十二个月", () => {
    const c = pricedConfig(); // 年付现价 2500*10=25000, 月付锁价2000
    const r = planPricedAutoTier({ ...renewBase(c), term: "annual", paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1, ...monthlyBasket });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("price_lock_basket_mismatch");
  });
  it("地区/数据包与锁价篮子不一致被拒", () => {
    const c = pricedConfig();
    const region = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1, ...monthlyBasket, locked_region_tier: "low" });
    expect(region.ok).toBe(false);
    if (!region.ok) expect(region.reason).toBe("price_lock_basket_mismatch");
    const packs = planPricedAutoTier({ ...renewBase(c), data_packs: ["trade"], paid_cents: 2400, locked_cents: 2400, cycles_since_lock: 1, ...monthlyBasket });
    expect(packs.ok).toBe(false);
    if (!packs.ok) expect(packs.reason).toBe("price_lock_basket_mismatch");
  });
  it("锁价缺篮子/篮子无锁价: fail-closed不静默套用", () => {
    const c = pricedConfig();
    const noBasket = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1 });
    expect(noBasket.ok).toBe(false);
    if (!noBasket.ok) expect(noBasket.reason).toBe("incomplete_price_lock_basket");
    const basketOnly = planPricedAutoTier({ ...renewBase(c), paid_cents: 2500, ...monthlyBasket });
    expect(basketOnly.ok).toBe(false);
    if (!basketOnly.ok) expect(basketOnly.reason).toBe("incomplete_price_lock");
  });
  it("同篮子锁价照常: 月付锁2000过, 年付锁20000过", () => {
    const c = pricedConfig();
    const m = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1, ...monthlyBasket });
    expect(m.ok).toBe(true);
    if (m.ok) expect(m.due_price_cents).toBe(2000);
    const a = planPricedAutoTier({ ...renewBase(c), term: "annual", paid_cents: 20000, locked_cents: 20000, cycles_since_lock: 1, locked_term: "annual", locked_region_tier: "developed", locked_data_packs: [] });
    expect(a.ok).toBe(true);
    if (a.ok) { expect(a.quoted_price_cents).toBe(25000); expect(a.due_price_cents).toBe(20000); }
  });
  it("非续费事件带锁价篮子被拒不静默吞", () => {
    const c = pricedConfig();
    const reg = planPricedAutoTier({ event: "register", userId: "usr-abc123", config: c, ...monthlyBasket });
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("unexpected_pricing_fields");
  });
});
