import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

// Renewal input already exact-shape (ghost discount/sellable/
// purchasable fail closed). adminSetPrice and quoteFlexiblePrice
// still silently swallowed ghost keys: an admin passing
// sellable:1/purchasable:true beside a price believed payment
// opened while the core stored only the price; a quote caller
// passing discount_cents believed it applied while the plain
// price was quoted. Exact shape only (optional now allowed).
const AT = "2026-12-23T16:20:00+08:00";
const setBase = {
  actor_is_admin: true, actor: "owner", field: "tier:medium",
  price_cents: 2500, at: AT, reason: "定价",
};

describe("flexible pricing input exact shape", () => {
  it("adminSetPrice ghost keys fail closed, never stored", () => {
    for (const ghost of [
      { sellable: 1 }, { purchasable: true }, { discount_cents: 100 },
    ]) {
      const r = adminSetPrice(defaultFlexiblePricing(), { ...setBase, ...ghost } as never);
      expect(r.ok).toBe(false);
    }
    expect(adminSetPrice(defaultFlexiblePricing(), setBase).ok).toBe(true);
    expect(adminSetPrice(defaultFlexiblePricing(), { ...setBase, now: AT }).ok).toBe(true);
  });

  it("quote ghost keys fail closed price=null", () => {
    const set = adminSetPrice(defaultFlexiblePricing(), setBase);
    if (!set.ok) throw new Error("setup");
    const qBase = { tier: "medium", term: "monthly", region_tier: "developed", data_packs: [] } as const;
    for (const ghost of [
      { discount_cents: 1000 }, { sellable: 1 }, { purchasable: true },
    ]) {
      const q = quoteFlexiblePrice(set.config, { ...qBase, ...ghost } as never);
      expect(q.price_cents).toBeNull();
      expect(q.purchasable).toBe(false);
    }
    expect(quoteFlexiblePrice(set.config, qBase).price_cents).toBe(2500);
    expect(quoteFlexiblePrice(set.config, { ...qBase, now: AT }).price_cents).toBe(2500);
  });
});
