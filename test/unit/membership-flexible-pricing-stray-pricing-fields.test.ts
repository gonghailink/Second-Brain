import { describe, expect, it } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { adminSetPrice, defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

// Pricing fields (term/region/paid amount/quote version/packs)
// only belong to payment_succeeded/renew. On register/refund/
// expire/downgrade they were silently swallowed: a register
// carrying term=annual + paid_cents read as a paid annual plan
// while the join quoted free 0, and a refund carrying
// paid_cents read as a priced refund while no money moved.
// Same fail-closed rule as stray termMonths/dates/day-config.
const cfg = () => defaultFlexiblePricing();
const AT = "2026-12-23T16:20:00+08:00";

describe("flexible pricing stray pricing fields on non-payment events", () => {
  it("register refuses term/region/paid/quote-version instead of swallowing", () => {
    for (const stray of [
      { term: "annual" },
      { region_tier: "developed" },
      { paid_cents: 2500 },
      { quote_config_version: 0 },
    ] as const) {
      const r = planPricedAutoTier({
        event: "register", userId: "usr-abc123", config: cfg(), ...stray,
      } as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("unexpected_pricing_fields");
    }
  });

  it("refund/expire/downgrade refuse pricing fields and packs", () => {
    for (const event of ["refund", "expire", "downgrade"] as const) {
      for (const stray of [
        { term: "monthly" },
        { paid_cents: 2500 },
        { data_packs: ["trade"] },
      ] as const) {
        const r = planPricedAutoTier({
          event, userId: "usr-abc123", currentTier: "medium",
          config: cfg(), ...stray,
        } as never);
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.reason).toBe("unexpected_pricing_fields");
      }
    }
  });

  it("null pricing fields are absence; payment path unaffected", () => {
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: cfg(),
      term: null, region_tier: null, paid_cents: null,
      quote_config_version: null, data_packs: [],
    } as never);
    expect(reg.ok).toBe(true);

    const set = adminSetPrice(cfg(), {
      actor_is_admin: true, actor: "owner", field: "tier:medium",
      price_cents: 2500, at: AT, reason: "set medium price", now: AT,
    });
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    const pay = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123",
      currentTier: "free", targetTier: "medium",
      paymentVerified: true, orderRef: "ord-1", config: set.config,
      term: "monthly", region_tier: "developed", data_packs: [],
      paid_cents: 2500, quote_config_version: set.config.version,
    });
    expect(pay.ok).toBe(true);
    if (pay.ok) expect(pay.quoted_price_cents).toBe(2500);
  });
});
