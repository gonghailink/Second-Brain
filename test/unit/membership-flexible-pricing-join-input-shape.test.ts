import { describe, expect, it } from "vitest";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

// The pricing join is the money gate between quote and upgrade,
// but its own input had no shape gate: null input threw, a
// string data_packs was iterated char-by-char as pack names, a
// numeric data_packs threw, and ghost keys (sellable/purchasable)
// beside the declared fields were silently swallowed while the
// caller believed they took effect. Same exact-shape rule as
// the pricing core entries: declared keys only, fail closed.
const cfg = () => defaultFlexiblePricing();

describe("flexible pricing join input shape", () => {
  it("malformed input fails closed, never throws", () => {
    for (const bad of [null, undefined, "register", 42, []] as unknown[]) {
      const r = planPricedAutoTier(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("input_invalid");
    }
  });

  it("ghost keys beside declared fields are refused, not swallowed", () => {
    const r = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: cfg(),
      sellable: 1, purchasable: true,
    } as never);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("input_invalid");
  });

  it("data_packs must be a dense string list, not a string/number", () => {
    for (const packs of ["trade", 42, { 0: "trade" }, ["trade", 7]] as unknown[]) {
      const r = planPricedAutoTier({
        event: "payment_succeeded", userId: "usr-abc123", currentTier: "free",
        targetTier: "medium", paymentVerified: true, orderRef: "ord-1",
        config: cfg(), term: "monthly", region_tier: "developed",
        data_packs: packs, paid_cents: 2500, quote_config_version: 0,
      } as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("input_invalid");
    }
    // Sparse list: hole must not count as a pack either.
    const sparse = ["trade", , "energy"] as string[];
    const r = planPricedAutoTier({
      event: "payment_succeeded", userId: "usr-abc123", currentTier: "free",
      targetTier: "medium", paymentVerified: true, orderRef: "ord-1",
      config: cfg(), term: "monthly", region_tier: "developed",
      data_packs: sparse, paid_cents: 2500, quote_config_version: 0,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("input_invalid");
  });

  it("declared optional keys still work (register happy path)", () => {
    const r = planPricedAutoTier({ event: "register", userId: "usr-abc123", config: cfg() });
    expect(r.ok).toBe(true);
  });
});
