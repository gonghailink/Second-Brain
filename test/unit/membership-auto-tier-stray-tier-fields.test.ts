import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";
import { planPricedAutoTier } from "../../src/lib/membership-auto-tier-pricing-core";
import { defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

describe("membership auto tier stray tier fields (price=null未开售)", () => {
  it("register carrying current/target tier fails closed, never silently free", () => {
    // Registration auto-assigns free; a targetTier=advanced was
    // swallowed, so the caller believed advanced was assigned.
    const target = planAutoTier({ event: "register", userId: "usr-abc123", targetTier: "advanced" });
    expect(target.ok).toBe(false);
    if (!target.ok) expect(target.reason).toBe("unexpected_tier_fields");
    const current = planAutoTier({ event: "register", userId: "usr-abc123", currentTier: "medium" });
    expect(current.ok).toBe(false);
    if (!current.ok) expect(current.reason).toBe("unexpected_tier_fields");
    // Priced wrapper dropped the fields before the core could see them.
    const priced = planPricedAutoTier({ event: "register", userId: "usr-abc123", targetTier: "advanced", config: defaultFlexiblePricing() });
    expect(priced.ok).toBe(false);
    if (!priced.ok) expect(priced.reason).toBe("unexpected_tier_fields");
  });
  it("refund/expire carrying target tier fails closed, never silently free", () => {
    // Refund/expire always land on free; a targetTier=medium was
    // swallowed, reading as a downgrade-to-medium that never ran.
    const refund = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium" });
    expect(refund.ok).toBe(false);
    if (!refund.ok) expect(refund.reason).toBe("unexpected_tier_fields");
    const expire = planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry" });
    expect(expire.ok).toBe(false);
    if (!expire.ok) expect(expire.reason).toBe("unexpected_tier_fields");
  });
  it("null tier fields are absence; legit moves still pass", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123", currentTier: null, targetTier: null });
    expect(reg.ok).toBe(true);
    const refund = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "advanced", targetTier: null });
    expect(refund.ok).toBe(true);
    if (refund.ok) expect(refund.tier).toBe("free");
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(up.ok).toBe(true);
  });
});
