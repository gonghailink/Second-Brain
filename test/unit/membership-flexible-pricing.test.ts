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
