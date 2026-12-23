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

// Adjacent gap in the shared audit-signature gate: line/paragraph
// separators (U+2028/U+2029) break audit log lines like a newline,
// non-ASCII spaces render as a regular space (a different stored
// signature that displays as another actor), and noncharacters /
// interlinear-annotation anchors render blank or as boxes. Both
// cores share the gate, so both must refuse at write and replay.
const AT = "2026-12-23T16:20:00+08:00";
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
  "own\u2028er", // line separator: breaks the audit log line
  "own\u2029er", // paragraph separator
  "own\u00a0er", // NBSP displays as a regular space
  "own\u2003er", // em space
  "own\u202fer", // narrow NBSP
  "own\u3000er", // ideographic space
  "own\ufdd0er", // noncharacter
  "own\ufffeer", // noncharacter
  "own\uffffer", // noncharacter
  "own\ufff9er", // interlinear annotation anchor
  "own\u{1fffe}er", // plane-end noncharacter
];

describe("audit signature separators/noncharacters parity", () => {
  it("flexible pricing refuses at write (actor and reason)", () => {
    for (const bad of BAD) {
      const r = setPrice(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("audit_attribution_required");
    }
    expect(setPrice("owner", "定\u2028价").ok).toBe(false);
    expect(setPrice("owner smith", "定价 调整").ok).toBe(true); // plain space ok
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
    tamperedPrice.audit[0].actor = "own\u00a0er";
    expect(validateFlexiblePricingConfig(tamperedPrice, Date.parse(AT) + 60_000).ok).toBe(false);

    const t = setTier("owner");
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const tamperedTier = structuredClone(t.config);
    tamperedTier.audit[0].reason = "改\u2028数值";
    expect(validateTierConfig(tamperedTier, Date.parse(AT) + 60_000).ok).toBe(false);
    expect(validateTierConfig(t.config, Date.parse(AT) + 60_000).ok).toBe(true);
  });
});
