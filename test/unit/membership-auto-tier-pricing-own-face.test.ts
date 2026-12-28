import { describe, expect, it } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing, adminSetPrice } from "../../src/lib/flexible-pricing-core";

// The priced auto-tier join is the money gate between quote and
// upgrade, but its input gate only looked at Object.keys:
// prototype-inherited declared fields impersonated a payment
// nobody declared, non-enumerable/symbol ghost keys were
// swallowed, a throwing getter crashed the fail-closed core,
// and a flipping term getter quoted monthly then read annual
// at TERM_MONTHS, minting a 12-month expiry on a monthly
// payment. Own-enumerable snapshot, read once; sellable=0.
function pricedConfig() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:medium", 2500], ["pack:trade", 800]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "admin", field, price_cents: v, at: "2026-12-23T16:30:00+08:00", reason: "test" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}
const pay = (c: ReturnType<typeof pricedConfig>) => ({
  event: "payment_succeeded" as const, userId: "usr-abc123", currentTier: "free",
  targetTier: "medium", paymentVerified: true, orderRef: "ord-1",
  config: c, term: "monthly" as const, region_tier: "developed",
  data_packs: [] as string[], paid_cents: 2500, quote_config_version: c.version,
});

describe("member auto-tier pricing own face", () => {
  it("inherited declared fields do not impersonate a payment; ghost keys refused", () => {
    const c = pricedConfig();
    const inherited = Object.create(pay(c));
    inherited.config = c;
    const r = planPricedAutoTier(inherited);
    expect(r.ok).toBe(false);
    const ghost = pay(c) as Record<string, unknown>;
    Object.defineProperty(ghost, "sellable", { value: 1, enumerable: false });
    expect(planPricedAutoTier(ghost as never).ok).toBe(false);
    const sym = pay(c) as Record<PropertyKey, unknown>;
    sym[Symbol("price")] = 100;
    expect(planPricedAutoTier(sym as never).ok).toBe(false);
    // Inherited stray sellable is not declared input: register
    // still lands free, sellable stays 0.
    const reg = Object.create({ sellable: 1, price: 100 });
    reg.event = "register"; reg.userId = "usr-abc123"; reg.config = defaultFlexiblePricing();
    const rr = planPricedAutoTier(reg);
    expect(rr.ok).toBe(true);
    if (rr.ok) { expect(rr.sellable).toBe(0); expect(rr.price).toBeNull(); }
  });

  it("throwing getter refused named, flipping term read once (monthly quote, monthly term)", () => {
    const c = pricedConfig();
    const boom = pay(c) as Record<string, unknown>;
    Object.defineProperty(boom, "paid_cents", { enumerable: true, get() { throw new Error("boom"); } });
    const r = planPricedAutoTier(boom as never);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("input_unreadable");
    let reads = 0;
    const flip = pay(c) as Record<string, unknown>;
    Object.defineProperty(flip, "term", {
      enumerable: true,
      get() { reads++; return reads === 1 ? "monthly" : "annual"; },
    });
    const f = planPricedAutoTier(flip as never);
    expect(reads).toBe(1);
    expect(f.ok).toBe(true);
    if (f.ok) {
      expect(f.term).toBe("monthly");
      expect(f.term_months).toBe(1);
      expect(f.quoted_price_cents).toBe(2500);
      expect(f.sellable).toBe(0);
    }
  });

  it("pack list snapshot: flipping element read once, ghost props refused, clean payment ok", () => {
    const c = pricedConfig();
    let reads = 0;
    const packs: string[] = [];
    Object.defineProperty(packs, "0", {
      enumerable: true,
      get() { reads++; return reads === 1 ? "trade" : "energy"; },
    });
    packs.length = 1;
    const r = planPricedAutoTier({ ...pay(c), data_packs: packs, paid_cents: 3300 });
    expect(reads).toBe(1);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.quoted_price_cents).toBe(3300);
    const ghostPacks = ["trade"] as string[] & Record<string, unknown>;
    Object.defineProperty(ghostPacks, "sellable", { value: 1, enumerable: false });
    expect(planPricedAutoTier({ ...pay(c), data_packs: ghostPacks, paid_cents: 3300 }).ok).toBe(false);
    const clean = planPricedAutoTier(pay(c));
    expect(clean.ok).toBe(true);
    if (clean.ok) {
      expect(clean.tier).toBe("medium");
      expect(clean.price).toBeNull();
      expect(clean.purchasable).toBe(false);
    }
  });
});
