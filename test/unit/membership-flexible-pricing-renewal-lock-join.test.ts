import { describe, it, expect } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing, adminSetPrice } from "../../src/lib/flexible-pricing-core";

function pricedConfig() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:entry", 1200], ["tier:medium", 2500], ["tier:advanced", 5500]] as const) {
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

describe("续费老用户锁价接合 (price=null未开售)", () => {
  it("锁定期内按锁价付续费过, 按现价付反而不对账", () => {
    const c = pricedConfig(); // 现价2500, 锁价2000, 周期1<=2
    const r = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quoted_price_cents).toBe(2500);
    expect(r.due_price_cents).toBe(2000);
    expect(r.price_lock_applied).toBe(true);
    const over = planPricedAutoTier({ ...renewBase(c), paid_cents: 2500, locked_cents: 2000, cycles_since_lock: 1, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.reason).toBe("paid_amount_mismatch_quote");
  });
  it("锁定期后+10%/周期封顶: 周期3应付2200不是2500", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({ ...renewBase(c), paid_cents: 2200, locked_cents: 2000, cycles_since_lock: 3, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.due_price_cents).toBe(2200);
  });
  it("无锁价续费照旧按现价, due=报价", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({ ...renewBase(c), paid_cents: 2500 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.due_price_cents).toBe(2500);
    expect(r.price_lock_applied).toBe(false);
  });
  it("锁价半对/畸形/非续费事件带锁价: fail-closed不静默吞", () => {
    const c = pricedConfig();
    const half = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000 });
    expect(half.ok).toBe(false);
    if (!half.ok) expect(half.reason).toBe("incomplete_price_lock");
    const zero = planPricedAutoTier({ ...renewBase(c), paid_cents: 0, locked_cents: 0, cycles_since_lock: 1, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] });
    expect(zero.ok).toBe(false);
    if (!zero.ok) expect(zero.reason).toBe("price_lock_invalid");
    const stray = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium",
      paymentVerified: true, orderRef: "ord-9", config: c, term: "monthly", region_tier: "developed",
      data_packs: [], paid_cents: 2000, quote_config_version: c.version,
      locked_cents: 2000, cycles_since_lock: 1, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [],
    });
    expect(stray.ok).toBe(false);
    if (!stray.ok) expect(stray.reason).toBe("unexpected_pricing_fields");
    const reg = planPricedAutoTier({ event: "register", userId: "usr-abc123", config: c, locked_cents: 2000, cycles_since_lock: 1, locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] });
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("unexpected_pricing_fields");
  });
});
