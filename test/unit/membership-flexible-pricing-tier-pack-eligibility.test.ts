import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// Four-tier定版: free tier has no data interface, entry chooses
// exactly one data source, medium/advanced buy packs selectively.
// That eligibility gate lived only in the auto-tier wrapper, so a
// direct quote consumer got a priced quote for an ineligible
// combination (free + pack, entry + many packs). The quote core
// itself must fail closed price=null; wrapper reasons unchanged.
const AT = "2026-12-23T16:20:00+08:00";
function priced(): FlexiblePricingConfig {
  let cfg = defaultFlexiblePricing();
  for (const [field, price_cents] of [
    ["tier:entry", 1000], ["tier:medium", 2500],
    ["pack:trade", 500], ["pack:energy", 700],
  ] as const) {
    const r = adminSetPrice(cfg, {
      actor_is_admin: true, actor: "owner", field,
      price_cents, at: AT, reason: "定价",
    });
    if (!r.ok) throw new Error(`setup ${field}`);
    cfg = r.config;
  }
  return cfg;
}
const q = (cfg: FlexiblePricingConfig, tier: string, data_packs: string[]) =>
  quoteFlexiblePrice(cfg, {
    tier: tier as never, term: "monthly",
    region_tier: "developed", data_packs, now: AT,
  });

describe("flexible pricing tier pack eligibility", () => {
  it("free tier with a priced pack never quotes", () => {
    const cfg = priced();
    const r = q(cfg, "free", ["trade"]);
    expect(r.price_cents).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.reason).toBe("free_tier_no_data_packs");
    // Free with no packs still quotes honest 0.
    expect(q(cfg, "free", []).price_cents).toBe(0);
  });

  it("entry tier quotes one distinct pack, never two", () => {
    const cfg = priced();
    expect(q(cfg, "entry", ["trade"]).price_cents).toBe(1500);
    // Duplicate of the chosen source is still one source.
    expect(q(cfg, "entry", ["trade", "trade"]).price_cents).toBe(1500);
    const r = q(cfg, "entry", ["trade", "energy"]);
    expect(r.price_cents).toBeNull();
    expect(r.reason).toBe("entry_one_data_source_only");
  });

  it("medium selective multi-pack quote unchanged", () => {
    const cfg = priced();
    expect(q(cfg, "medium", ["trade", "energy"]).price_cents).toBe(3700);
  });
});
