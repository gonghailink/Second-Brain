import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";

// A pending quote named no leg: tier price null, term discount
// null and an unpriced pack all collapsed into price_pending /
// pack_price_pending, and the first unpriced pack masked every
// other pending leg — the consumer could not tell the admin
// what to set, and the upgrade refusal carried nothing either.
// pending_legs/pending_zh name every pending leg of the basket
// from the config itself; priced/free/invalid quotes carry [].
const AT = "2026-12-23T19:20:00+08:00";
function set(c: FlexiblePricingConfig, field: string, v: number | null) {
  const r = adminSetPrice(c, {
    actor_is_admin: true, actor: "owner", field,
    price_cents: v, at: AT, reason: "定价",
  });
  expect(r.ok).toBe(true);
  return r.ok ? r.config : c;
}

describe("flexible pricing quote pending legs (price=null, not deployed)", () => {
  it("tier+term both pending are both named, not one price_pending", () => {
    const q = quoteFlexiblePrice(defaultFlexiblePricing(), {
      tier: "entry", term: "quarterly",
      region_tier: "developed", data_packs: [],
    });
    expect(q.price_cents).toBeNull();
    expect(q.purchasable).toBe(false);
    expect(q.reason).toBe("price_pending");
    expect(q.pending_legs).toEqual(["tier:entry", "term:quarterly"]);
    expect(q.pending_zh).toContain("入门档价格待定");
    expect(q.pending_zh).toContain("三个月付时效待定");
  });

  it("unpriced packs do not mask tier/term legs; every pack named", () => {
    let c = defaultFlexiblePricing();
    c = set(c, "pack:trade", 1000);
    const q = quoteFlexiblePrice(c, {
      tier: "medium", term: "semiannual",
      region_tier: "developed", data_packs: ["trade", "energy", "food"],
    });
    expect(q.price_cents).toBeNull();
    expect(q.reason).toBe("pack_price_pending");
    expect(q.pending_legs).toEqual([
      "tier:medium", "term:semiannual", "pack:energy", "pack:food",
    ]);
    expect(q.pending_zh).toContain("数据包energy价格待定");
    expect(q.pending_zh).toContain("数据包food价格待定");
    expect(q.pending_zh).not.toContain("trade");
  });

  it("priced and free quotes carry no pending legs", () => {
    let c = defaultFlexiblePricing();
    c = set(c, "tier:medium", 2500);
    const q = quoteFlexiblePrice(c, {
      tier: "medium", term: "monthly",
      region_tier: "developed", data_packs: [],
    });
    expect(q.price_cents).toBe(2500);
    expect(q.pending_legs).toEqual([]);
    expect(q.pending_zh).toBe("");
    const free = quoteFlexiblePrice(c, {
      tier: "free", term: "quarterly",
      region_tier: "developed", data_packs: [],
    });
    expect(free.price_cents).toBe(0);
    expect(free.pending_legs).toEqual([]);
  });

  it("upgrade refusal carries the pending legs to the caller", () => {
    const r = planPricedAutoTier({
      config: defaultFlexiblePricing(),
      event: "payment_succeeded",
      userId: "u1",
      currentTier: "free",
      targetTier: "entry",
      term: "quarterly",
      region_tier: "developed",
      data_packs: [],
      paid_cents: 0,
      quote_config_version: 0,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("price_pending_no_upgrade");
      expect((r as { pending_legs?: string[] }).pending_legs)
        .toEqual(["tier:entry", "term:quarterly"]);
    }
  });
});
