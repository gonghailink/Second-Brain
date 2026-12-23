import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

describe("membership auto tier", () => {
  it("register auto free tier + free repo plan", () => {
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("free");
    expect(r.storage_quota_bytes).toBe(4 * 1024 * 1024);
    expect(r.repo_action).toBe("create_free_repo");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("verified payment auto upgrades tier quota features", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium", paymentVerified: true, orderRef: "ord-1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.storage_quota_bytes).toBe(1024 * 1024 * 1024);
    expect(r.iot_device_quota).toBe(5);
    expect(r.features).toContain("group_chat");
    expect(r.features).toContain("buy_goods"); // superset
  });
  it("unverified payment never upgrades", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "advanced", paymentVerified: false });
    expect(r.ok).toBe(false);
  });
  it("refund and expire auto downgrade readonly export, data kept", () => {
    for (const event of ["refund", "expire"] as const) {
      const r = planAutoTier({ event, userId: "usr-abc123", currentTier: "advanced" });
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.tier).toBe("free");
      expect(r.readonly).toBe(true);
      expect(r.export_allowed).toBe(true);
      expect(r.data_deleted).toBe(false);
    }
  });
  it("downgrade payment target lower than current rejected; bad user rejected", () => {
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", paymentVerified: true }).ok).toBe(false);
    expect(planAutoTier({ event: "register", userId: "../etc" }).ok).toBe(false);
  });
});

describe("membership auto tier lifecycle renew/downgrade", () => {
  it("verified renewal same paid tier keeps tier, extends", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, orderRef: "ord-r1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.readonly).toBe(false);
    expect(r.lifecycle_action).toBe("renew_extend");
  });
  it("unverified or free renewal rejected", () => {
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: false }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "free", targetTier: "free", paymentVerified: true }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "advanced", paymentVerified: true }).ok).toBe(false);
  });
  it("paid downgrade at term end to lower paid tier, data kept", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.storage_quota_bytes).toBe(1024 * 1024 * 1024);
    expect(r.readonly).toBe(false);
    expect(r.data_deleted).toBe(false);
    expect(r.lifecycle_action).toBe("downgrade_at_term_end");
  });
  it("downgrade to free readonly; upgrade via downgrade rejected", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "entry", targetTier: "free" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.readonly).toBe(true);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "entry", targetTier: "advanced" }).ok).toBe(false);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "free", targetTier: "free" }).ok).toBe(false);
  });
});
