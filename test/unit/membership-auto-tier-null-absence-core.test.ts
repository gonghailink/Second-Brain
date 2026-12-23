import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

const NOW = "2026-12-23T00:00:00.000Z";
const EXP = "2027-06-15T00:00:00.000Z";

describe("membership auto tier null-absence core gate (price=null未开售)", () => {
  it("JSON null dates/term/day-config are absence in core, same as pricing wrapper", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123",
      currentExpiresAt: null, now: null, termMonths: null } as never);
    expect(reg.ok).toBe(true);
    const down = planAutoTier({ event: "downgrade", userId: "usr-abc123",
      currentTier: "advanced", targetTier: "entry",
      currentExpiresAt: null, now: null } as never);
    expect(down.ok).toBe(true);
    if (down.ok) expect(down.tier_change_pending).toBeNull();
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123",
      currentTier: "free", targetTier: "medium", paymentVerified: true,
      currentExpiresAt: EXP, now: NOW, termMonths: 12,
      reminderDays: null, graceDays: null } as never);
    expect(up.ok).toBe(true);
    if (up.ok) { expect(up.reminder_days).toBe(7); expect(up.grace_days).toBe(7); }
  });
  it("one null one real date is still a half pair, never silently dateless", () => {
    const d = planAutoTier({ event: "downgrade", userId: "usr-abc123",
      currentTier: "advanced", targetTier: "entry",
      currentExpiresAt: null, now: NOW } as never);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.reason).toBe("incomplete_downgrade_dates");
    const r = planAutoTier({ event: "renew", userId: "usr-abc123",
      currentTier: "medium", targetTier: "medium", paymentVerified: true,
      currentExpiresAt: EXP, now: NOW, termMonths: null } as never);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_renewal_dates");
  });
  it("stray null day-config on non-money events is absence, real values still rejected", () => {
    expect(planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium",
      reminderDays: null, graceDays: null } as never).ok).toBe(true);
    const bad = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium",
      reminderDays: 3 } as never);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe("unexpected_day_config");
  });
});
