import { describe, expect, it } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

// Pending downgrade names the tier effective now, but the
// top-level quota/features/readonly already read as the
// target tier — a consumer applying those fields strips
// the already-paid entitlement early. The entitlement
// effective now must be derived in-core alongside.
describe("membership auto tier effective-now entitlement", () => {
  it("pending downgrade: effective-now entitlement is current tier's", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "free", currentExpiresAt: "2027-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier_change_pending).toBe(true);
    // Target face still reported for scheduling.
    expect(r.tier).toBe("free");
    expect(r.readonly).toBe(true);
    // Effective now: advanced quota/features, not readonly.
    expect(r.storage_quota_bytes_effective_now).toBe(10 * 1024 * 1024 * 1024);
    expect(r.iot_device_quota_effective_now).toBe(100);
    expect(r.group_quota_effective_now).toBe(10);
    expect(r.readonly_effective_now).toBe(false);
    expect(r.label_zh_effective_now).toBe("高级档");
    expect(r.features_effective_now).toContain("data_api");
  });
  it("past-expiry downgrade: effective-now equals target", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "free", currentExpiresAt: "2026-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.storage_quota_bytes_effective_now).toBe(r.storage_quota_bytes);
    expect(r.readonly_effective_now).toBe(true);
    expect(r.label_zh_effective_now).toBe("免费档");
  });
  it("undated downgrade: effective-now honestly null", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.storage_quota_bytes_effective_now).toBeNull();
    expect(r.iot_device_quota_effective_now).toBeNull();
    expect(r.group_quota_effective_now).toBeNull();
    expect(r.readonly_effective_now).toBeNull();
    expect(r.label_zh_effective_now).toBeNull();
    expect(r.features_effective_now).toBeNull();
  });
  it("register/upgrade: effective-now equals planned face", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok && reg.storage_quota_bytes_effective_now).toBe(reg.ok && reg.storage_quota_bytes);
    expect(reg.ok && reg.readonly_effective_now).toBe(false);
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium", paymentVerified: true });
    expect(up.ok && up.iot_device_quota_effective_now).toBe(5);
    expect(up.ok && up.group_quota_effective_now).toBe(1);
    expect(up.ok && up.label_zh_effective_now).toBe("中级档");
  });
});
