import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

// Malformed shapes must fail closed with a reason, never throw
// or mislabel: quote/validate already refuse a null config, but
// adminSetPrice dereferenced config.audit before validating and
// threw; a sparse data_packs array slipped past .every (holes
// are skipped), so the hole counted as a second data source
// (entry) or an unpriced pack (medium) instead of bad input.
describe("flexible pricing malformed shape fail-closed", () => {
  const input = {
    actor_is_admin: true,
    actor: "owner",
    field: "tier:medium",
    price_cents: 2500,
    at: "2026-12-23T16:20:00+08:00",
    reason: "定价",
  } as const;

  it("adminSetPrice null/undefined config returns config_invalid, never throws", () => {
    for (const bad of [null, undefined]) {
      const r = adminSetPrice(bad as never, { ...input });
      expect(r).toEqual({ ok: false, reason: "config_invalid" });
    }
  });

  it("sparse data_packs is quote_input_invalid, not a phantom source/pack", () => {
    let c = defaultFlexiblePricing();
    for (const [field, v] of [["tier:entry", 1200], ["tier:medium", 2500], ["pack:trade", 1000]] as const) {
      const r = adminSetPrice(c, { ...input, field, price_cents: v });
      expect(r.ok).toBe(true);
      if (r.ok) c = r.config;
    }
    const sparse = ["trade", ,] as unknown as string[];
    for (const tier of ["entry", "medium"] as const) {
      const q = quoteFlexiblePrice(c, { tier, term: "monthly", region_tier: "developed", data_packs: sparse });
      expect(q.price_cents).toBeNull();
      expect(q.reason).toBe("quote_input_invalid");
    }
    // Dense list still quotes: entry one source, price set, not on sale.
    const ok = quoteFlexiblePrice(c, { tier: "entry", term: "monthly", region_tier: "developed", data_packs: ["trade"] });
    expect(ok.price_cents).toBe(2200);
    expect(ok.purchasable).toBe(false);
  });
});
