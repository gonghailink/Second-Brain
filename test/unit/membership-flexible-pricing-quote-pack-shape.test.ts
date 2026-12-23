import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// Admin pack keys are SKUs (^[a-z0-9_-]{1,64}$, reserved keys
// refused), but the quote only bounded entry length: "", "Trade",
// " trade", "trade:energy", "__proto__" all passed quote shape,
// counted toward tier pack eligibility, and read as
// pack_price_pending — a malformed SKU masquerading as an unpriced
// pack, and padded variants counting as distinct sources. Quote
// entries must pass the same SKU gate, fail-closed price=null.
const AT = "2026-12-23T16:20:00+08:00";
function priced(): FlexiblePricingConfig {
  let cfg = defaultFlexiblePricing();
  for (const [field, price_cents] of [
    ["tier:entry", 1000], ["tier:medium", 2500], ["pack:trade", 500],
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

describe("flexible pricing quote pack shape", () => {
  it("malformed pack SKUs fail closed as quote_input_invalid", () => {
    const cfg = priced();
    for (const bad of ["", "Trade", " trade", "trade ", "trade:energy",
      "__proto__", "constructor", "prototype", "贸易", "a b", "-"]) {
      // "-" alone is a legal SKU shape; skip it below.
      if (bad === "-") continue;
      const r = q(cfg, "medium", [bad]);
      expect(r.price_cents, bad).toBeNull();
      expect(r.purchasable, bad).toBe(false);
      expect(r.reason, bad).toBe("quote_input_invalid");
    }
  });

  it("padded variant does not count as a second entry source", () => {
    const cfg = priced();
    // Shape gate fires before eligibility: not entry_one_data_source_only.
    expect(q(cfg, "entry", ["trade", " trade"]).reason).toBe("quote_input_invalid");
    // Valid single source still quotes; well-formed unpriced pack
    // still reads pending, not invalid.
    expect(q(cfg, "entry", ["trade"]).price_cents).toBe(1500);
    expect(q(cfg, "medium", ["energy-2_x"]).reason).toBe("pack_price_pending");
  });
});
