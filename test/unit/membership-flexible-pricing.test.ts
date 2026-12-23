import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  quoteFlexiblePrice,
  resolveRenewalPrice,
} from "../../src/lib/flexible-pricing-core";

describe("flexible pricing admin-set, default null", () => {
  it("defaults price=null not purchasable sellable=0", () => {
    const c = defaultFlexiblePricing();
    expect(c.sellable).toBe(0);
    const q = quoteFlexiblePrice(c, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [] });
    expect(q.price_cents).toBeNull();
    expect(q.purchasable).toBe(false);
  });
  it("non-admin cannot set price fail-closed", () => {
    const c = defaultFlexiblePricing();
    const r = adminSetPrice(c, { actor_is_admin: false, actor: "u1", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "x" });
    expect(r.ok).toBe(false);
    expect(c.tier_monthly_cents.medium).toBeNull();
  });
  it("admin sets tier/pack/term/region with audit trail", () => {
    let c = defaultFlexiblePricing();
    for (const [field, v] of [["tier:medium", 2500], ["pack:trade", 1000], ["term:quarterly_months_paid", 2.85], ["region:upper_middle", 0.6]] as const) {
      const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
      expect(r.ok).toBe(true);
      if (r.ok) c = r.config;
    }
    expect(c.version).toBe(4);
    expect(c.audit).toHaveLength(4);
    expect(c.audit[0]).toMatchObject({ field: "tier:medium", old_value: null, new_value: 2500, actor: "owner" });
    const q = quoteFlexiblePrice(c, { tier: "medium", term: "quarterly", region_tier: "upper_middle", data_packs: ["trade"] });
    // (2500+1000)*2.85*0.6 = 5985
    expect(q.price_cents).toBe(5985);
    expect(q.purchasable).toBe(false); // payment not opened by pricing alone
  });
  it("invalid price rejected, unset back to null audited", () => {
    const c = defaultFlexiblePricing();
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: -5, at: "t", reason: "x" }).ok).toBe(false);
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:nope", price_cents: 100, at: "t", reason: "x" }).ok).toBe(false);
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: null, at: "t", reason: "撤价" });
    expect(r.ok).toBe(true);
  });
  it("old user lock: 2 cycles locked, then capped +10%/cycle", () => {
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 1 })).toBe(2500);
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 2 })).toBe(2500);
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 2600, cycles_since_lock: 5 })).toBe(2600);
  });
});

import { validateFlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

describe("flexible pricing config integrity + quote breakdown", () => {
  it("valid default and admin-set configs pass integrity", () => {
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing()).ok).toBe(true);
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(validateFlexiblePricingConfig(r.config).ok).toBe(true);
  });
  it("tampered config fail-closed: sellable/version/audit/negative price", () => {
    const base = defaultFlexiblePricing();
    for (const bad of [
      { ...base, sellable: 1 },
      { ...base, version: 3 },
      { ...base, tier_monthly_cents: { ...base.tier_monthly_cents, medium: -100 } },
      { ...base, tier_monthly_cents: { ...base.tier_monthly_cents, free: 100 } },
      { ...base, term_months_paid: { ...base.term_months_paid, quarterly: 9 } },
    ]) {
      expect(validateFlexiblePricingConfig(bad as never).ok).toBe(false);
      const q = quoteFlexiblePrice(bad as never, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [] });
      expect(q.price_cents).toBeNull();
      expect(q.reason).toBe("config_invalid");
    }
  });
  it("duplicate packs charged once, quote exposes breakdown", () => {
    let c = defaultFlexiblePricing();
    for (const [field, v] of [["tier:medium", 2500], ["pack:trade", 1000]] as const) {
      const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
      if (r.ok) c = r.config;
    }
    const q = quoteFlexiblePrice(c, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: ["trade", "trade"] });
    expect(q.price_cents).toBe(3500);
    expect(q.breakdown).toMatchObject({ tier_monthly_cents: 2500, packs_monthly_cents: 1000, months_paid: 1, distinct_packs: ["trade"] });
  });
  it("admin rejects empty actor/reason and term discount beyond term length", () => {
    const c = defaultFlexiblePricing();
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "", field: "tier:entry", price_cents: 900, at: "t", reason: "x" }).ok).toBe(false);
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: 900, at: "t", reason: "" }).ok).toBe(false);
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "term:quarterly_months_paid", price_cents: 9, at: "t", reason: "x" }).ok).toBe(false);
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "term:monthly_months_paid", price_cents: 0.5, at: "t", reason: "x" }).ok).toBe(false);
  });
});

describe("flexible pricing audit replay integrity", () => {
  it("price changed without audit, or audit chain forged, fail-closed", () => {
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const good = r.config;
    expect(validateFlexiblePricingConfig(good).ok).toBe(true);
    // silently raise price, audit untouched
    const silent = { ...good, tier_monthly_cents: { ...good.tier_monthly_cents, medium: 9900 } };
    expect(validateFlexiblePricingConfig(silent).ok).toBe(false);
    expect(quoteFlexiblePrice(silent, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [] }).reason).toBe("config_invalid");
    // forge audit new_value to match silent price but old_value chain broken
    const forged = { ...silent, audit: [{ ...good.audit[0], old_value: 1234, new_value: 9900 }] };
    expect(validateFlexiblePricingConfig(forged).ok).toBe(false);
    // ghost pack / ghost region key with no audit
    const ghostPack = { ...good, data_pack_monthly_cents: { trade: 100 } };
    expect(validateFlexiblePricingConfig(ghostPack).ok).toBe(false);
    const ghostRegion = { ...good, region_coefficient: { ...good.region_coefficient, mars: 0.1 } };
    expect(validateFlexiblePricingConfig(ghostRegion).ok).toBe(false);
    // unknown audit field
    const unknownField = { ...good, audit: [{ ...good.audit[0], field: "tier:god" }] };
    expect(validateFlexiblePricingConfig(unknownField).ok).toBe(false);
  });
});
