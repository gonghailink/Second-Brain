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
const lock = { locked_term: "monthly", locked_region_tier: "developed", locked_data_packs: [] as string[] };

describe("续费锁价省额中文单源 (price=null未开售)", () => {
  it("锁定期内具名省额与应付句, 不靠消费方自减", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({ ...renewBase(c), paid_cents: 2000, locked_cents: 2000, cycles_since_lock: 1, ...lock });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.price_lock_saved_cents).toBe(500);
    expect(r.due_summary_zh).toBe("续费现价2500美分，老用户锁价应付2000美分，省500美分，未开售");
  });
  it("封顶期省额随应付派生: 周期3应付2200省300", () => {
    const c = pricedConfig();
    const r = planPricedAutoTier({ ...renewBase(c), paid_cents: 2200, locked_cents: 2000, cycles_since_lock: 3, ...lock });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.price_lock_saved_cents).toBe(300);
    expect(r.due_summary_zh).toBe("续费现价2500美分，老用户锁价应付2200美分，省300美分，未开售");
  });
  it("无锁/锁价不低于现价诚实省0, 不宣称锁价省", () => {
    const c = pricedConfig();
    const noLock = planPricedAutoTier({ ...renewBase(c), paid_cents: 2500 });
    expect(noLock.ok).toBe(true);
    if (!noLock.ok) return;
    expect(noLock.price_lock_saved_cents).toBe(0);
    expect(noLock.due_summary_zh).toBe("续费现价2500美分，应付2500美分，未开售");
    const dearer = planPricedAutoTier({ ...renewBase(c), paid_cents: 2500, locked_cents: 3000, cycles_since_lock: 1, ...lock });
    expect(dearer.ok).toBe(true);
    if (!dearer.ok) return;
    expect(dearer.price_lock_applied).toBe(false);
    expect(dearer.price_lock_saved_cents).toBe(0);
    expect(dearer.due_summary_zh).toBe("续费现价2500美分，应付2500美分，未开售");
  });
});
