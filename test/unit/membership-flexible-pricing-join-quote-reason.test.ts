import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";

// The priced join collapsed every null quote into
// price_pending_no_upgrade: a corrupt config, a malformed quote
// basket and a below-minimum price all read as "price pending",
// so the admin waited to set a price that was already set (or
// chased a pending leg that does not exist) while the real
// cause — config_invalid / quote_input_invalid /
// price_below_minimum — stayed invisible. Only a genuinely
// pending basket is price_pending_no_upgrade (pending legs
// named); every other null quote keeps its own reason,
// fail-closed either way. price=null, sellable=0, undeployed.
const AT = "2026-12-23T19:29:00+08:00";
function set(c: FlexiblePricingConfig, field: string, v: number | null) {
  const r = adminSetPrice(c, {
    actor_is_admin: true, actor: "owner", field,
    price_cents: v, at: AT, reason: "定价",
  });
  expect(r.ok).toBe(true);
  return r.ok ? r.config : c;
}
const pay = (config: FlexiblePricingConfig, extra: object = {}) =>
  planPricedAutoTier({
    config,
    event: "payment_succeeded",
    userId: "u1",
    currentTier: "free",
    targetTier: "entry",
    term: "monthly",
    region_tier: "developed",
    data_packs: [],
    paid_cents: 0,
    quote_config_version: config.version,
    ...extra,
  } as Parameters<typeof planPricedAutoTier>[0]);

describe("flexible pricing join quote reason (price=null, not deployed)", () => {
  it("corrupt config is config_invalid, not price pending", () => {
    const c = set(defaultFlexiblePricing(), "tier:entry", 1200);
    const tampered = { ...c, version: 999 };
    const r = pay(tampered);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("config_invalid");
      expect((r as { pending_legs?: string[] }).pending_legs).toEqual([]);
    }
  });

  it("malformed quote basket is quote_input_invalid, not pending", () => {
    const c = set(defaultFlexiblePricing(), "tier:entry", 1200);
    const badRegion = pay(c, { region_tier: "atlantis" });
    expect(badRegion.ok).toBe(false);
    if (!badRegion.ok) expect(badRegion.reason).toBe("quote_input_invalid");
    const badTerm = pay(c, { term: "weekly" });
    expect(badTerm.ok).toBe(false);
    if (!badTerm.ok) expect(badTerm.reason).toBe("quote_input_invalid");
  });

  it("below-minimum quote keeps its reason; pending stays pending", () => {
    const c = set(defaultFlexiblePricing(), "tier:entry", 1);
    const r = pay(c, { region_tier: "low" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("price_below_minimum");
    const pending = pay(defaultFlexiblePricing());
    expect(pending.ok).toBe(false);
    if (!pending.ok) {
      expect(pending.reason).toBe("price_pending_no_upgrade");
      expect((pending as { pending_legs?: string[] }).pending_legs)
        .toEqual(["tier:entry"]);
    }
  });
});
