import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";

// A tampered config must never quote — and must not lend its
// forged version to callers either. quoteFlexiblePrice echoed
// config.version verbatim on the config_invalid path (999, a
// string, an object), and the priced auto-tier wrapper quoted
// register at 0 and echoed the version on register/refund
// without validating the config at all, so a forged version
// read as the current pricing version downstream.
describe("flexible pricing config version trust", () => {
  const quoteInput = {
    tier: "medium",
    term: "monthly",
    region_tier: "developed",
    data_packs: [],
  } as const;

  it("quote on tampered config reports config_version null, never the forged version", () => {
    for (const version of [999, "999", { sellable: true }, -1, 1.5]) {
      const c = { ...defaultFlexiblePricing(), version } as never;
      const q = quoteFlexiblePrice(c, { ...quoteInput });
      expect(q.price_cents).toBeNull();
      expect(q.reason).toBe("config_invalid");
      expect(q.config_version).toBeNull();
    }
  });

  it("register with tampered config fails closed instead of quoting 0 at a forged version", () => {
    const c = { ...defaultFlexiblePricing(), version: 999 };
    const r = planPricedAutoTier({ event: "register", userId: "usr-abc123", config: c });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("config_invalid");
  });

  it("refund lifecycle still proceeds on tampered config but echoes no forged version", () => {
    const c = { ...defaultFlexiblePricing(), version: 999 };
    const r = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium", config: c,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.quoted_price_cents).toBeNull();
      expect(r.config_version).toBeNull();
    }
  });

  it("valid config register/refund keep honest version", () => {
    const reg = planPricedAutoTier({
      event: "register", userId: "usr-abc123", config: defaultFlexiblePricing(),
    });
    expect(reg.ok).toBe(true);
    if (reg.ok) {
      expect(reg.quoted_price_cents).toBe(0);
      expect(reg.config_version).toBe(0);
    }
    const ref = planPricedAutoTier({
      event: "refund", userId: "usr-abc123", currentTier: "medium",
      config: defaultFlexiblePricing(),
    });
    expect(ref.ok).toBe(true);
    if (ref.ok) expect(ref.config_version).toBe(0);
  });
});
