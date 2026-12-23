import { describe, expect, it } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

// Pending downgrade: entitlement effective now is derived, but
// the repo plan still carries the TARGET tier's quota — a
// consumer applying repo/quota now shrinks the paid repo early
// (advanced->free pending already plans a 4MiB single repo).
describe("membership auto tier repo effective now", () => {
  it("pending downgrade: repo effective now keeps current tier quota", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "free", currentExpiresAt: "2027-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Target repo plan still reported for scheduling.
    expect(r.repo_plan.quota_bytes).toBe(4 * 1024 * 1024);
    expect(r.repo_effective_now?.quota_bytes).toBe(10 * 1024 * 1024 * 1024);
    expect(r.repo_effective_now?.tier).toBe("data_expanded");
    expect(r.repo_effective_now?.upgrade_available).toBe(false);
    expect(r.repo_quota_bytes_effective_now).toBe(r.storage_quota_bytes_effective_now);
  });
  it("past-expiry downgrade: repo effective now equals target plan", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "free", currentExpiresAt: "2026-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.repo_effective_now?.quota_bytes).toBe(r.repo_plan.quota_bytes);
    expect(r.repo_quota_bytes_effective_now).toBe(4 * 1024 * 1024);
  });
  it("undated downgrade: repo effective now honestly null", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.repo_effective_now).toBeNull();
    expect(r.repo_quota_bytes_effective_now).toBeNull();
  });
  it("register/upgrade: repo effective now equals planned repo", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok && reg.repo_effective_now?.quota_bytes).toBe(reg.ok && reg.repo_plan.quota_bytes);
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium", paymentVerified: true });
    expect(up.ok && up.repo_effective_now?.quota_bytes).toBe(1024 * 1024 * 1024);
    expect(up.ok && up.repo_quota_bytes_effective_now).toBe(up.ok && up.storage_quota_bytes_effective_now);
  });
});
