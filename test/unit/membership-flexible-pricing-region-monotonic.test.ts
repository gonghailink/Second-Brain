import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  validateFlexiblePricingConfig,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

const AT = "2026-12-23T17:40:00+08:00";
const NOW = "2026-12-23T17:45:00+08:00";
const set = (c: ReturnType<typeof defaultFlexiblePricing>, field: string, v: number | null) =>
  adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: AT, reason: "地区系数", now: NOW });

describe("region coefficient monotonicity (developed baseline, step down)", () => {
  it("write path rejects inversion: low above lower_middle, developed below upper_middle", () => {
    const c = defaultFlexiblePricing(); // 1 / 0.6 / 0.35 / 0.2
    expect(set(c, "region:low", 2)).toMatchObject({ ok: false, reason: "region_coefficient_monotonicity_broken" });
    expect(set(c, "region:low", 0.36).ok).toBe(false);
    expect(set(c, "region:developed", 0.5).ok).toBe(false);
    expect(set(c, "region:upper_middle", 1.01).ok).toBe(false);
    expect(set(c, "region:lower_middle", 0.19).ok).toBe(false);
  });
  it("equal coefficients allowed, values stay admin-settable", () => {
    const c = defaultFlexiblePricing();
    expect(set(c, "region:low", 0.35).ok).toBe(true); // equal lower_middle
    expect(set(c, "region:developed", 0.6).ok).toBe(true); // equal upper_middle
    const r = set(c, "region:developed", 1.5);
    expect(r.ok).toBe(true);
    if (r.ok) expect(validateFlexiblePricingConfig(r.config, NOW).ok).toBe(true);
  });
  it("stored inverted config fails validation and never quotes", () => {
    const c = defaultFlexiblePricing();
    c.region_coefficient.low = 2; // tampered, no audit
    expect(validateFlexiblePricingConfig(c, NOW).ok).toBe(false);
    const q = quoteFlexiblePrice(c, { tier: "free", term: "monthly", region_tier: "low", data_packs: [], now: NOW });
    expect(q.price_cents).toBeNull();
    expect(q.purchasable).toBe(false);
  });
  it("audit replay rejects a chain that inverts mid-way", () => {
    // Forged chain: low 0.2 -> 0.9 in one audited step, stored matches replay.
    const c = defaultFlexiblePricing();
    c.region_coefficient.low = 0.9;
    c.version = 1;
    c.audit = [{ seq: 1, actor: "owner", field: "region:low", old_value: 0.2, new_value: 0.9, at: AT, reason: "地区系数" }];
    expect(validateFlexiblePricingConfig(c, NOW)).toMatchObject({ ok: false, reason: "region_coefficient_monotonicity_broken" });
  });
});
