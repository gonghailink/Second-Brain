import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  validateFlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";
import {
  defaultTierConfig,
  adminSetTierValue,
  validateTierConfig,
} from "../../src/lib/membership-tier-config-core";

// Adjacent gap in the shared audit-signature gate: it refuses many
// invisible format chars by explicit range, but whole Cf (format)
// families were missing — Arabic/Syriac/Kaithi number signs,
// deprecated format chars U+206A-206F, Egyptian hieroglyph format
// controls, shorthand format controls and musical begin/end
// controls. They render invisibly or alter joining, so a stored
// price-change signature can display as a different actor.
// Both cores share the gate: refuse at write and on replay.
const AT = "2026-12-23T17:52:00+08:00";
const setPrice = (actor: string, reason = "定价") =>
  adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true, actor, field: "tier:medium",
    price_cents: 2500, at: AT, reason,
  });
const setTier = (actor: string, reason = "改数值") =>
  adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true, actor, field: "medium:iot_device_quota",
    value: 6, at: AT, reason, now: AT,
  });

const BAD = [
  "own\u0600er", // Arabic number sign (Cf)
  "own\u06dder", // Arabic end of ayah (Cf)
  "own\u070fer", // Syriac abbreviation mark (Cf)
  "own\u0890er", // Arabic pound mark above (Cf)
  "own\u08e2er", // Arabic disputed end of ayah (Cf)
  "own\u206aer", // inhibit symmetric swapping (deprecated Cf)
  "own\u206fer", // nominal digit shapes (deprecated Cf)
  "own\u{110bd}er", // Kaithi number sign (Cf)
  "own\u{13430}er", // Egyptian hieroglyph vertical joiner (Cf)
  "own\u{1bca0}er", // shorthand format letter overlap (Cf)
  "own\u{1d173}er", // musical symbol begin beam (Cf)
  "own\u{1d17a}er", // musical symbol end phrase (Cf)
];

describe("audit signature format-char (Cf) parity", () => {
  it("flexible pricing refuses at write (actor and reason)", () => {
    for (const bad of BAD) {
      const r = setPrice(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("audit_attribution_required");
    }
    expect(setPrice("owner", "定\u206a价").ok).toBe(false);
    expect(setPrice("owner smith", "定价 调整").ok).toBe(true);
    expect(setPrice("掌舵人", "中档定价").ok).toBe(true);
  });
  it("tier config refuses the same signatures at write", () => {
    for (const bad of BAD) {
      const r = setTier(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("audit_attribution_required");
    }
    expect(setTier("owner smith").ok).toBe(true);
  });
  it("stored replay refuses tampered signatures in both cores", () => {
    const p = setPrice("owner");
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const tamperedPrice = structuredClone(p.config);
    tamperedPrice.audit[0].actor = "own\u206aer";
    expect(validateFlexiblePricingConfig(tamperedPrice, Date.parse(AT) + 60_000).ok).toBe(false);

    const t = setTier("owner");
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const tamperedTier = structuredClone(t.config);
    tamperedTier.audit[0].reason = "改\u{1d173}数值";
    expect(validateTierConfig(tamperedTier, Date.parse(AT) + 60_000).ok).toBe(false);
    expect(validateTierConfig(t.config, Date.parse(AT) + 60_000).ok).toBe(true);
  });
});
