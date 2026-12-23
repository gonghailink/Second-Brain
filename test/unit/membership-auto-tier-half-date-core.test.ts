import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

const NOW = "2026-12-23T00:00:00.000Z";
const EXP = "2027-06-15T00:00:00.000Z";

describe("membership auto tier half-date core gate (price=null未开售)", () => {
  it("downgrade/expire with only now fails closed in core, not just pricing wrapper", () => {
    const d = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", now: NOW });
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.reason).toBe("incomplete_downgrade_dates");
    const e = planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "medium", now: NOW });
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.reason).toBe("incomplete_expire_dates");
  });
  it("renew with only now fails closed; refund half date pair fails closed", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, now: NOW });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("incomplete_renewal_dates");
    const f = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium", currentExpiresAt: EXP });
    expect(f.ok).toBe(false);
    if (!f.ok) expect(f.reason).toBe("incomplete_refund_dates");
    const f2 = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium", now: NOW });
    expect(f2.ok).toBe(false);
    if (!f2.ok) expect(f2.reason).toBe("incomplete_refund_dates");
  });
  it("complete pairs and dateless moves still pass", () => {
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: EXP, now: NOW }).ok).toBe(true);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry" }).ok).toBe(true);
    expect(planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium", currentExpiresAt: EXP, now: NOW }).ok).toBe(true);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true }).ok).toBe(true);
  });
});
