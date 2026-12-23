import { describe, expect, it } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

// Paid downgrade is pending until term end, but the plan's
// tier/quota already read as the target tier — a consumer
// applying tier immediately strips the already-paid term.
// The pending state, the tier effective now, and whole days
// until effectiveness must be derived in-core.
describe("membership auto tier downgrade pending face", () => {
  it("future expiry: pending, current tier still effective", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "2027-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("entry");
    expect(r.tier_change_pending).toBe(true);
    expect(r.tier_effective_now).toBe("advanced");
    expect(r.days_until_tier_effective).toBe(174);
    expect(r.tier_change_pending_zh).toContain("待生效");
  });
  it("past expiry: effective now, not pending", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "2026-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier_change_pending).toBe(false);
    expect(r.tier_effective_now).toBe("entry");
    expect(r.days_until_tier_effective).toBe(0);
  });
  it("undated downgrade: pending honestly unknown", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier_change_pending).toBeNull();
    expect(r.tier_effective_now).toBeNull();
    expect(r.days_until_tier_effective).toBeNull();
  });
  it("register/upgrade effective immediately, not pending", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok && reg.tier_change_pending).toBe(false);
    expect(reg.ok && reg.tier_effective_now).toBe("free");
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(up.ok && up.tier_change_pending).toBe(false);
    expect(up.ok && up.tier_effective_now).toBe("entry");
    expect(up.ok && up.days_until_tier_effective).toBe(0);
  });
});
