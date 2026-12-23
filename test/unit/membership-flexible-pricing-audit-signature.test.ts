import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  validateFlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// Parity with tier-config audit attribution: price-change
// signatures render in admin summary and persist in D1, so
// invisible/bidi/non-canonical signatures must fail closed
// at write and on stored replay — same gate both cores.
const AT = "2026-12-23T16:20:00+08:00";
const set = (actor: string, reason = "定价") =>
  adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true, actor, field: "tier:medium",
    price_cents: 2500, at: AT, reason,
  });

describe("flexible pricing audit signature parity", () => {
  it("refuses invisible/bidi/C1 signatures at write", () => {
    for (const bad of [
      "own\u200ber", "own\u202eer", "owner\ufeff", "own\u00ader",
      "own\u0085er", "own\u3164er", "own\u2800er", "\u061cowner",
    ]) {
      const r = set(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("audit_attribution_required");
    }
    expect(set("owner", "定\u200b价").ok).toBe(false);
  });
  it("refuses non-canonical and lone-surrogate signatures", () => {
    expect(set("cafe\u0301").ok).toBe(false); // decomposed, displays café
    expect(set("own\ud800er").ok).toBe(false); // lone surrogate
    expect(set("café").ok).toBe(true); // composed NFC passes
    expect(set("掌舵人").ok).toBe(true);
  });
  it("stored replay refuses spoofed signature fail-closed", () => {
    const r = set("owner");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const tampered = structuredClone(r.config);
    tampered.audit[0].actor = "own\u202eer";
    const v = validateFlexiblePricingConfig(tampered, Date.parse(AT) + 60_000);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toBe("audit_entry_invalid");
    expect(validateFlexiblePricingConfig(r.config, Date.parse(AT) + 60_000).ok).toBe(true);
  });
});
