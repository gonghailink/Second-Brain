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
    for (const [field, v] of [["tier:medium", 2500], ["pack:trade", 1000], ["term:quarterly_months_paid", 2.85], ["region:upper_middle", 0.55]] as const) {
      const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
      expect(r.ok).toBe(true);
      if (r.ok) c = r.config;
    }
    expect(c.version).toBe(4);
    expect(c.audit).toHaveLength(4);
    expect(c.audit[0]).toMatchObject({ field: "tier:medium", old_value: null, new_value: 2500, actor: "owner" });
    const q = quoteFlexiblePrice(c, { tier: "medium", term: "quarterly", region_tier: "upper_middle", data_packs: ["trade"] });
    // (2500+1000)*2.85*0.55 = 5486.25 -> 5486
    expect(q.price_cents).toBe(5486);
    expect(q.purchasable).toBe(false); // payment not opened by pricing alone
  });
  it("invalid price rejected, unset back to null audited", () => {
    const c = defaultFlexiblePricing();
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: -5, at: "t", reason: "x" }).ok).toBe(false);
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:nope", price_cents: 100, at: "t", reason: "x" }).ok).toBe(false);
    const set = adminSetPrice(c, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: 900, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
    expect(set.ok).toBe(true);
    if (set.ok) {
      const r = adminSetPrice(set.config, { actor_is_admin: true, actor: "o", field: "tier:entry", price_cents: null, at: "2026-12-23T16:21:00+08:00", reason: "撤价" });
      expect(r.ok).toBe(true);
    }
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

describe("flexible pricing audit chronology", () => {
  it("backdated/garbage time, blank attribution, no-op change fail-closed", () => {
    const r1 = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价" });
    expect(r1.ok).toBe(true); if (!r1.ok) return;
    // backdated second change rejected at write time
    expect(adminSetPrice(r1.config, { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2600, at: "2026-12-23T16:19:00+08:00", reason: "改价" }).ok).toBe(false);
    // garbage timestamp rejected
    expect(adminSetPrice(r1.config, { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2600, at: "t", reason: "改价" }).ok).toBe(false);
    // no-op change rejected (no audit noise / version bump)
    expect(adminSetPrice(r1.config, { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:21:00+08:00", reason: "改价" }).ok).toBe(false);
    // tampered stored audit: backdated / blank actor / no-op entry
    const r2 = adminSetPrice(r1.config, { actor_is_admin: true, actor: "owner", field: "tier:entry", price_cents: 900, at: "2026-12-23T16:22:00+08:00", reason: "定价" });
    expect(r2.ok).toBe(true); if (!r2.ok) return;
    const backdated = { ...r2.config, audit: [r2.config.audit[0], { ...r2.config.audit[1], at: "2026-12-23T16:00:00+08:00" }] };
    expect(validateFlexiblePricingConfig(backdated).ok).toBe(false);
    const blankActor = { ...r2.config, audit: [{ ...r2.config.audit[0], actor: "  " }, r2.config.audit[1]] };
    expect(validateFlexiblePricingConfig(blankActor).ok).toBe(false);
    const garbageAt = { ...r2.config, audit: [{ ...r2.config.audit[0], at: "not-a-time" }, r2.config.audit[1]] };
    expect(validateFlexiblePricingConfig(garbageAt).ok).toBe(false);
    expect(quoteFlexiblePrice(backdated, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [] }).reason).toBe("config_invalid");
  });
});

describe("flexible pricing audit time strictness (future / timezone / impossible date)", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  it("future-dated price change rejected, does not lock out later legit change", () => {
    const future = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2099-01-01T00:00:00+08:00", reason: "定价", now: NOW });
    expect(future.ok).toBe(false);
    const legit = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:29:00+08:00", reason: "定价", now: NOW });
    expect(legit.ok).toBe(true);
    // small clock skew (<=5min) tolerated
    const skew = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:34:00+08:00", reason: "定价", now: NOW });
    expect(skew.ok).toBe(true);
  });
  it("timezone-less / date-only / impossible-date timestamps rejected", () => {
    for (const at of ["2026-12-23T16:20:00", "2026-12-23", "Dec 23 2026", "2026-02-31T10:00:00+08:00", "2026-12-23T25:00:00+08:00"]) {
      expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at, reason: "定价", now: NOW }).ok).toBe(false);
    }
  });
  it("stored future-dated audit fails validation and quote fail-closed", () => {
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const futureStored = { ...r.config, audit: [{ ...r.config.audit[0], at: "2099-01-01T00:00:00+08:00" }] };
    expect(validateFlexiblePricingConfig(futureStored, NOW).ok).toBe(false);
    expect(quoteFlexiblePrice(futureStored, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [], now: NOW }).reason).toBe("config_invalid");
    const noTzStored = { ...r.config, audit: [{ ...r.config.audit[0], at: "2026-12-23T16:20:00" }] };
    expect(validateFlexiblePricingConfig(noTzStored, NOW).ok).toBe(false);
    // appending onto a tampered/future chain is refused, not extended
    expect(adminSetPrice(futureStored, { actor_is_admin: true, actor: "owner", field: "tier:entry", price_cents: 900, at: "2026-12-23T16:29:00+08:00", reason: "定价", now: NOW }).ok).toBe(false);
  });
});

describe("flexible pricing audit entry shape + canonical timestamp strictness", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const good = () => {
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价", now: NOW });
    if (!r.ok) throw new Error("setup");
    return r.config;
  };
  it("malformed stored audit entries fail-closed, never throw", () => {
    const g = good();
    for (const audit of [
      [null],
      [{ ...g.audit[0], actor: 123 }],
      [{ ...g.audit[0], field: 42 }],
      [{ ...g.audit[0], reason: null }],
      [{ ...g.audit[0], ghost: true }],
      [{ ...g.audit[0], actor: " owner " }],
      [{ ...g.audit[0], old_value: "2500" }],
    ]) {
      const bad = { ...g, audit } as never;
      expect(validateFlexiblePricingConfig(bad, NOW).ok).toBe(false);
      expect(quoteFlexiblePrice(bad, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [], now: NOW }).reason).toBe("config_invalid");
    }
  });
  it("non-canonical timestamps rejected: padded, fake offset, pre-system year", () => {
    for (const at of [
      " 2026-12-23T16:20:00+08:00 ",
      "2026-12-23T16:20:00-14:00",
      "2026-12-23T16:20:00+14:01",
      "1999-12-31T23:59:59Z",
      "1970-01-01T00:00:00Z",
    ]) {
      expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at, reason: "定价", now: NOW }).ok).toBe(false);
    }
    // real extreme offsets still pass
    for (const at of ["2026-12-23T16:20:00+14:00", "2026-12-22T13:20:00-12:00", "2026-12-23T13:20:00+05:45"]) {
      expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at, reason: "定价", now: NOW }).ok).toBe(true);
    }
    // padded attribution rejected at write time
    expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: " owner", field: "tier:medium", price_cents: 2500, at: "2026-12-23T16:20:00+08:00", reason: "定价", now: NOW }).ok).toBe(false);
  });
});

describe("flexible pricing audit shape: canonical field / top-level / attribution / write-input types", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  it("multi-colon audit field rejected at write and in stored config", () => {
    for (const field of ["tier:medium:extra", "pack:trade:x", "term:quarterly_months_paid:x", "region:developed:x", "tier::medium", ":medium", "tier:"]) {
      expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field, price_cents: 2500, at: AT, reason: "定价", now: NOW }).ok).toBe(false);
    }
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const stored = { ...r.config, audit: [{ ...r.config.audit[0], field: "tier:medium:extra" }] };
    expect(validateFlexiblePricingConfig(stored, NOW).ok).toBe(false);
    expect(quoteFlexiblePrice(stored, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [], now: NOW }).reason).toBe("config_invalid");
  });
  it("top-level ghost/missing keys and control-char attribution fail-closed", () => {
    const base = defaultFlexiblePricing();
    expect(validateFlexiblePricingConfig({ ...base, purchasable: true } as never, NOW).ok).toBe(false);
    const { data_pack_monthly_cents: _drop, ...missing } = base;
    expect(validateFlexiblePricingConfig(missing as never, NOW).ok).toBe(false);
    const r = adminSetPrice(base, { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    for (const audit of [
      [{ ...r.config.audit[0], actor: "own\ner" }],
      [{ ...r.config.audit[0], reason: "定价\t伪造" }],
      [{ ...r.config.audit[0], reason: "x".repeat(501) }],
    ]) {
      expect(validateFlexiblePricingConfig({ ...r.config, audit }, NOW).ok).toBe(false);
    }
    expect(adminSetPrice(base, { actor_is_admin: true, actor: "own\ner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW }).ok).toBe(false);
  });
  it("write-input shape: non-boolean admin flag and string numeric values rejected, never throw", () => {
    const base = defaultFlexiblePricing();
    for (const input of [
      { actor_is_admin: "yes", actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW },
      { actor_is_admin: 1, actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW },
      { actor_is_admin: true, actor: "owner", field: "region:developed", price_cents: "0.5", at: AT, reason: "定价", now: NOW },
      { actor_is_admin: true, actor: "owner", field: "term:quarterly_months_paid", price_cents: "2", at: AT, reason: "定价", now: NOW },
      { actor_is_admin: true, actor: "owner", field: 42, price_cents: 2500, at: AT, reason: "定价", now: NOW },
      null,
    ]) {
      expect(adminSetPrice(base, input as never).ok).toBe(false);
    }
    // legit shapes still pass
    expect(adminSetPrice(base, { actor_is_admin: true, actor: "owner", field: "region:developed", price_cents: 0.9, at: AT, reason: "定价", now: NOW }).ok).toBe(true);
  });
});

describe("flexible pricing audit shape: prototype-chain field keys", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  it("pack/region prototype keys rejected at write, never produce broken audit", () => {
    for (const field of ["pack:__proto__", "pack:constructor", "pack:prototype", "region:__proto__", "region:constructor", "region:toString", "region:hasOwnProperty"]) {
      const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field, price_cents: 1000, at: AT, reason: "定价", now: NOW });
      expect(r.ok).toBe(false);
    }
    // legit pack/region still pass and validate
    const ok = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "pack:trade", price_cents: 1000, at: AT, reason: "定价", now: NOW });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(validateFlexiblePricingConfig(ok.config, NOW).ok).toBe(true);
  });
  it("stored audit with prototype field / quote with prototype pack fail-closed, price never NaN", () => {
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    for (const field of ["pack:__proto__", "region:constructor"]) {
      const stored = { ...r.config, audit: [{ ...r.config.audit[0], field }] };
      expect(validateFlexiblePricingConfig(stored, NOW).ok).toBe(false);
    }
    for (const pack of ["__proto__", "constructor", "toString"]) {
      const q = quoteFlexiblePrice(r.config, { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [pack], now: NOW });
      expect(q.price_cents).toBeNull();
      // Quote pack entries pass the admin SKU gate: reserved /
      // non-SKU names are malformed input, not unpriced packs.
      expect(q.reason).toBe("quote_input_invalid");
    }
  });
});

describe("flexible pricing quote input: prototype/invalid tier+term", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  it("prototype/unknown tier or term, malformed packs fail-closed price=null never NaN/throw", () => {
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: 2500, at: AT, reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const base = { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [], now: NOW };
    for (const bad of [
      { ...base, tier: "__proto__" }, { ...base, tier: "constructor" }, { ...base, tier: "gold" },
      { ...base, term: "__proto__" }, { ...base, term: "constructor" }, { ...base, term: "weekly" },
      { ...base, data_packs: null }, { ...base, data_packs: "trade" }, { ...base, data_packs: [42] },
      { ...base, region_tier: "__proto__" }, null,
    ]) {
      const q = quoteFlexiblePrice(r.config, bad as never);
      expect(q.price_cents).toBeNull();
      expect(q.purchasable).toBe(false);
      expect(q.reason).toBe("quote_input_invalid");
    }
    const ok = quoteFlexiblePrice(r.config, base as never);
    expect(ok.price_cents).toBe(2500);
    expect(ok.purchasable).toBe(false);
  });
});

describe("flexible pricing numeric bounds: renewal + quote overflow", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  it("malformed renewal inputs fail-closed null, never NaN/negative discount", () => {
    for (const bad of [
      { locked_cents: NaN, current_cents: 4000, cycles_since_lock: 3 },
      { locked_cents: 2500, current_cents: Infinity, cycles_since_lock: 3 },
      { locked_cents: -2500, current_cents: 4000, cycles_since_lock: 3 },
      { locked_cents: 2500.5, current_cents: 4000, cycles_since_lock: 3 },
      { locked_cents: 2500, current_cents: 4000, cycles_since_lock: -1 },
      { locked_cents: 2500, current_cents: 4000, cycles_since_lock: 2.5 },
      null,
    ]) expect(resolveRenewalPrice(bad as never)).toBeNull();
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
  });
  it("unsafe-integer prices rejected at write; quote overflow price=null", () => {
    const huge = Number.MAX_SAFE_INTEGER + 2;
    expect(adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: huge, at: AT, reason: "定价", now: NOW }).ok).toBe(false);
    const r = adminSetPrice(defaultFlexiblePricing(), { actor_is_admin: true, actor: "owner", field: "tier:medium", price_cents: Number.MAX_SAFE_INTEGER, at: AT, reason: "定价", now: NOW });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const q = quoteFlexiblePrice(r.config, { tier: "medium", term: "annual", region_tier: "developed", data_packs: [], now: NOW });
    expect(q.price_cents).toBeNull();
    expect(q.reason).toBe("price_overflow");
  });
});

describe("flexible pricing numeric bounds: tiny multipliers never quote zero", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  const set = (config: ReturnType<typeof defaultFlexiblePricing>, field: string, price_cents: number | null) =>
    adminSetPrice(config, { actor_is_admin: true, actor: "owner", field, price_cents, at: AT, reason: "定价", now: NOW });
  it("term/region multipliers must be hundredth precision, micro values rejected at write", () => {
    for (const [field, v] of [
      ["term:quarterly_months_paid", 0.0000001],
      ["term:quarterly_months_paid", 2.855],
      ["region:low", 0.0000001],
      ["region:low", 0.355],
    ] as const) expect(set(defaultFlexiblePricing(), field, v).ok).toBe(false);
    // Legit hundredth values still settable (candidates 2.85 / 0.35).
    expect(set(defaultFlexiblePricing(), "term:quarterly_months_paid", 2.85).ok).toBe(true);
    expect(set(defaultFlexiblePricing(), "region:low", 0.35).ok).toBe(true);
  });
  it("stored micro multiplier fails validation; paid quote rounding to zero fail-closed", () => {
    const r = set(defaultFlexiblePricing(), "tier:medium", 2500);
    expect(r.ok).toBe(true); if (!r.ok) return;
    const tampered = JSON.parse(JSON.stringify(r.config));
    tampered.region_coefficient.low = 0.0000001;
    expect(validateFlexiblePricingConfig(tampered, NOW).ok).toBe(false);
    const q = quoteFlexiblePrice(tampered, { tier: "medium", term: "monthly", region_tier: "low", data_packs: [], now: NOW });
    expect(q.price_cents).toBeNull();
    // Even legit bounds: 1-cent paid tier in low region rounds to 0, never free.
    const r2 = set(defaultFlexiblePricing(), "tier:entry", 1);
    expect(r2.ok).toBe(true); if (!r2.ok) return;
    const q2 = quoteFlexiblePrice(r2.config, { tier: "entry", term: "monthly", region_tier: "low", data_packs: [], now: NOW });
    expect(q2.price_cents).toBeNull();
    expect(q2.reason).toBe("price_below_minimum");
    // Free tier with no packs still quotes honest 0.
    const q3 = quoteFlexiblePrice(r2.config, { tier: "free", term: "monthly", region_tier: "low", data_packs: [], now: NOW });
    expect(q3.price_cents).toBe(0);
  });
  it("tier monthly prices monotonic: higher tier never cheaper, across unpriced middle", () => {
    // Adjacent inversion at write: entry 3000 then medium 1000.
    const r1 = set(defaultFlexiblePricing(), "tier:entry", 3000);
    expect(r1.ok).toBe(true); if (!r1.ok) return;
    expect(set(r1.config, "tier:medium", 1000).ok).toBe(false);
    // Cross-null inversion: medium unpriced, advanced below entry.
    expect(set(r1.config, "tier:advanced", 1000).ok).toBe(false);
    // Ordered across null and equal prices still settable (not hardcoded).
    const r2 = set(r1.config, "tier:advanced", 3000);
    expect(r2.ok).toBe(true); if (!r2.ok) return;
    expect(set(r2.config, "tier:medium", 2999).ok).toBe(false);
    expect(set(r2.config, "tier:medium", 3000).ok).toBe(true);
    // Stored inverted config (valid audit chain shape) fails validation + quote null.
    const stored = JSON.parse(JSON.stringify(r2.config));
    stored.tier_monthly_cents.advanced = 1000;
    expect(validateFlexiblePricingConfig(stored, NOW).ok).toBe(false);
    const q = quoteFlexiblePrice(stored, { tier: "advanced", term: "monthly", region_tier: "developed", data_packs: [], now: NOW });
    expect(q.price_cents).toBeNull();
  });
});

describe("flexible pricing numeric bounds: zero lock + pre-scale overflow", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  const set = (config: ReturnType<typeof defaultFlexiblePricing>, field: string, price_cents: number | null) =>
    adminSetPrice(config, { actor_is_admin: true, actor: "owner", field, price_cents, at: AT, reason: "定价", now: NOW });
  it("zero locked price never locks a paid renewal to free forever", () => {
    expect(resolveRenewalPrice({ locked_cents: 0, current_cents: 4000, cycles_since_lock: 1 })).toBeNull();
    expect(resolveRenewalPrice({ locked_cents: 0, current_cents: 4000, cycles_since_lock: 10 })).toBeNull();
    // Both zero is honest free; paid lock still works.
    expect(resolveRenewalPrice({ locked_cents: 0, current_cents: 0, cycles_since_lock: 10 })).toBe(0);
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
  });
  it("unsafe tier+pack sum fails closed even when tiny multipliers scale it back to safe", () => {
    let r = set(defaultFlexiblePricing(), "tier:medium", Number.MAX_SAFE_INTEGER);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "pack:trade", Number.MAX_SAFE_INTEGER);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "term:annual_months_paid", null);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "term:quarterly_months_paid", 0.01);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "region:low", 0.01);
    expect(r.ok).toBe(true); if (!r.ok) return;
    const q = quoteFlexiblePrice(r.config, { tier: "medium", term: "quarterly", region_tier: "low", data_packs: ["trade"], now: NOW });
    expect(q.price_cents).toBeNull();
    expect(q.purchasable).toBe(false);
    expect(q.reason).toBe("price_overflow");
  });
});

describe("flexible pricing numeric boundary: exact half-cent rounding", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  const set = (config: ReturnType<typeof defaultFlexiblePricing>, field: string, price_cents: number | null) =>
    adminSetPrice(config, { actor_is_admin: true, actor: "owner", field, price_cents, at: AT, reason: "定价", now: NOW });
  it("quote rounds exact .5 cents up, float error never shaves a cent", () => {
    // 625 * 5.56 * 1.18 = 4100.5 exactly, but binary float gives
    // 4100.499999999999 and Math.round shaved it to 4100.
    let r = set(defaultFlexiblePricing(), "tier:medium", 625);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "term:semiannual_months_paid", 5.56);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "region:developed", 1.18);
    expect(r.ok).toBe(true); if (!r.ok) return;
    const q = quoteFlexiblePrice(r.config, { tier: "medium", term: "semiannual", region_tier: "developed", data_packs: [], now: NOW });
    expect(q.price_cents).toBe(4101);
    expect(q.purchasable).toBe(false);
  });
  it("renewal +10% cap rounds exact .5 cents down and huge cycles stay bounded", () => {
    // 5 * 1.1 = 5.5 exactly; a cap is a maximum, so floor to 5
    // (half-up to 6 would be a +20% rise, breaching the cap).
    expect(resolveRenewalPrice({ locked_cents: 5, current_cents: 100, cycles_since_lock: 3 })).toBe(5);
    expect(resolveRenewalPrice({ locked_cents: 15, current_cents: 100, cycles_since_lock: 3 })).toBe(16);
    expect(resolveRenewalPrice({ locked_cents: 1, current_cents: 100, cycles_since_lock: 1000000 })).toBe(100);
  });
});

describe("flexible pricing exact rounding: renewal cap never exceeds +10%", () => {
  it("cap rounds down: half-up would breach the +10%/cycle promise", () => {
    // 5 * 1.1 = 5.5 -> 6 is +20%, over the stated cap; floor to 5.
    expect(resolveRenewalPrice({ locked_cents: 5, current_cents: 100, cycles_since_lock: 3 })).toBe(5);
    // 15 * 1.1 = 16.5 -> 17 is +13.3%; floor to 16 (+6.7% <= cap).
    expect(resolveRenewalPrice({ locked_cents: 15, current_cents: 100, cycles_since_lock: 3 })).toBe(16);
    // Exact caps unchanged; current below cap still wins.
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
    expect(resolveRenewalPrice({ locked_cents: 15, current_cents: 16, cycles_since_lock: 3 })).toBe(16);
    expect(resolveRenewalPrice({ locked_cents: 1, current_cents: 100, cycles_since_lock: 1000000 })).toBe(100);
  });
});

describe("flexible pricing term discount monotonicity", () => {
  const NOW = "2026-12-23T16:30:00+08:00";
  const AT = "2026-12-23T16:20:00+08:00";
  const set = (config: ReturnType<typeof defaultFlexiblePricing>, field: string, price_cents: number | null) =>
    adminSetPrice(config, { actor_is_admin: true, actor: "owner", field, price_cents, at: AT, reason: "定价", now: NOW });
  it("longer term never costs more per month than a shorter term", () => {
    // Quarterly 2.85/3=0.95 per month; annual default 10/12=0.833 ok.
    let r = set(defaultFlexiblePricing(), "term:quarterly_months_paid", 2.85);
    expect(r.ok).toBe(true); if (!r.ok) return;
    // Semiannual 6/6=1.0 per month > quarterly 0.95: inversion.
    expect(set(r.config, "term:semiannual_months_paid", 6).ok).toBe(false);
    // Candidate ladder 5.4/6=0.9 stays ordered.
    r = set(r.config, "term:semiannual_months_paid", 5.4);
    expect(r.ok).toBe(true); if (!r.ok) return;
    // Raising annual to 12/12=1.0 breaks vs semiannual 0.9.
    expect(set(r.config, "term:annual_months_paid", 12).ok).toBe(false);
    expect(validateFlexiblePricingConfig(r.config, NOW).ok).toBe(true);
  });
  it("inversion across an unpriced middle term fails closed", () => {
    // Quarterly deep discount 1.5/3=0.5; semiannual null; annual
    // default 10/12=0.833 > 0.5, so setting quarterly must reject.
    expect(set(defaultFlexiblePricing(), "term:quarterly_months_paid", 1.5).ok).toBe(false);
    // Unprice annual first, then the deep quarterly is ordered.
    let r = set(defaultFlexiblePricing(), "term:annual_months_paid", null);
    expect(r.ok).toBe(true); if (!r.ok) return;
    r = set(r.config, "term:quarterly_months_paid", 1.5);
    expect(r.ok).toBe(true);
  });
});

describe("flexible pricing renewal cap: one-sided zero fails closed", () => {
  it("paid lock with zero current price never renews free", () => {
    // A paid tier/pack price is positive-or-null in this config,
    // never 0 (adminSetPrice rejects 0, quote fails below-minimum
    // instead of quoting 0). current_cents=0 beside a paid lock is
    // a pending price coerced to 0 or corrupt data — the mirror of
    // the zero-lock gap. Fail closed null, never a free renewal.
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 0, cycles_since_lock: 1 })).toBeNull();
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 0, cycles_since_lock: 10 })).toBeNull();
    // Both zero stays honest free; paid lock still caps normally.
    expect(resolveRenewalPrice({ locked_cents: 0, current_cents: 0, cycles_since_lock: 10 })).toBe(0);
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
  });
});

describe("flexible pricing renewal cap: exact input shape, canonical zero", () => {
  it("ghost keys fail closed, never silently swallowed", () => {
    // A caller passing discount/sellable/purchasable beside the
    // three renewal fields believes it took effect; the core
    // ignored it and quoted the plain cap. Exact shape only.
    for (const bad of [
      { locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3, discount_cents: 1000 },
      { locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3, sellable: 1 },
      { locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3, purchasable: true },
      { locked_cents: 0, current_cents: 0, cycles_since_lock: 1, price_cents: 0 },
    ]) expect(resolveRenewalPrice(bad as never)).toBeNull();
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: 4000, cycles_since_lock: 3 })).toBe(2750);
  });
  it("negative zero is canonical zero, never a -0 price", () => {
    // Math.min(-0, -0) is -0: a signed-zero price leaks to
    // callers comparing with Object.is / storing the raw value.
    const free = resolveRenewalPrice({ locked_cents: -0, current_cents: -0, cycles_since_lock: 1 });
    expect(free).toBe(0);
    expect(Object.is(free, -0)).toBe(false);
    // One-sided -0 beside a paid price stays fail-closed.
    expect(resolveRenewalPrice({ locked_cents: -0, current_cents: 4000, cycles_since_lock: 1 })).toBeNull();
    expect(resolveRenewalPrice({ locked_cents: 2500, current_cents: -0, cycles_since_lock: 1 })).toBeNull();
  });
});
