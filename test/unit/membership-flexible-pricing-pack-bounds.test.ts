import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  validateFlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// Pack keys were the one unbounded string in the pricing core:
// actor/reason cap at 500, but pack:<key> accepted a key of any
// length into the audit chain and stored config (config bloat
// that replay then has to carry forever), and a quote accepted a
// data_packs array of any size, echoing every distinct entry back
// in breakdown. Shape bounds only — prices stay admin-settable.
const AT = "2026-12-23T16:20:00+08:00";
const setPack = (key: string) =>
  adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true, actor: "owner", field: `pack:${key}`,
    price_cents: 500, at: AT, reason: "定价",
  });

describe("flexible pricing pack bounds", () => {
  it("overlong pack key rejected at write and in stored config", () => {
    expect(setPack("a".repeat(64)).ok).toBe(true);
    expect(setPack("a".repeat(65)).ok).toBe(false);
    expect(setPack("a".repeat(100000)).ok).toBe(false);
    // Stored config carrying an overlong pack key (forged audit
    // chain included) fails validation, never quotes.
    const good = setPack("trade");
    if (!good.ok) throw new Error("setup");
    const forged = JSON.parse(JSON.stringify(good.config));
    const longKey = "b".repeat(65);
    forged.data_pack_monthly_cents = { [longKey]: 500 };
    forged.audit[0].field = `pack:${longKey}`;
    expect(validateFlexiblePricingConfig(forged, AT).ok).toBe(false);
    const q = quoteFlexiblePrice(forged, {
      tier: "free", term: "monthly", region_tier: "developed",
      data_packs: [longKey], now: AT,
    });
    expect(q.price_cents).toBeNull();
    expect(q.purchasable).toBe(false);
  });

  it("quote pack list bounded, overlong entry fail-closed price=null", () => {
    const set = adminSetPrice(defaultFlexiblePricing(), {
      actor_is_admin: true, actor: "owner", field: "tier:medium",
      price_cents: 2500, at: AT, reason: "定价",
    });
    if (!set.ok) throw new Error("setup");
    const base = { tier: "medium", term: "monthly", region_tier: "developed" } as const;
    // 128 entries (duplicates deduped) still quotes.
    expect(quoteFlexiblePrice(set.config, {
      ...base, data_packs: Array(128).fill("trade"), now: AT,
    }).reason).toBe("pack_price_pending");
    const huge = quoteFlexiblePrice(set.config, {
      ...base, data_packs: Array(129).fill("trade"), now: AT,
    });
    expect(huge.price_cents).toBeNull();
    expect(huge.reason).toBe("quote_input_invalid");
    const longEntry = quoteFlexiblePrice(set.config, {
      ...base, data_packs: ["a".repeat(65)], now: AT,
    });
    expect(longEntry.price_cents).toBeNull();
    expect(longEntry.reason).toBe("quote_input_invalid");
  });
});
