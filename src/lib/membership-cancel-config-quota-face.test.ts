import { describe, expect, it } from "vitest";
import { decideMembershipCancel } from "./membership-cancel-core";

const NOW = Date.UTC(2026, 11, 28);
const paid = { iot_connect: true, storage_expanded: true };
const cfg = (medium: unknown, free: unknown) =>
  ({ tiers: { medium: { storage_quota_bytes: medium }, free: { storage_quota_bytes: free } } }) as never;

describe("member cancel config/quota face", () => {
  it("corrupt config fails closed instead of crashing or auditing garbage quota", () => {
    for (const config of [
      {} as never,
      { tiers: {} } as never,
      { tiers: { medium: null, free: { storage_quota_bytes: 10 } } } as never,
      cfg(Number.NaN, 10),
      cfg(Number.POSITIVE_INFINITY, 10),
      cfg(-5, 10),
      cfg(0, 10),
      cfg(1.5, 10),
      cfg("1073741824", 10),
      cfg(100, Number.NaN),
      cfg(100, -1),
      // Monotonicity inversion: paid quota below free quota is
      // a corrupt config, never a silent zero-release cancel.
      cfg(10, 100),
      [] as never,
      "config" as never,
    ]) {
      const r = decideMembershipCancel({
        entitlements: paid, config, requestedAt: NOW, now: NOW,
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("tier_config_invalid");
      expect(r.data_deleted).toBe(false);
      expect(r.price).toBeNull();
    }
  });

  it("array or throwing entitlements never count as grants", () => {
    const arr = Object.assign([], paid);
    const r1 = decideMembershipCancel({
      entitlements: arr as never, requestedAt: NOW, now: NOW,
    });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toBe("already_free");

    const throwing = {};
    Object.defineProperty(throwing, "iot_connect", {
      get() { throw new Error("boom"); },
    });
    const r2 = decideMembershipCancel({
      entitlements: throwing, requestedAt: NOW, now: NOW,
    });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.reason).toBe("entitlements_invalid");
  });

  it("valid config and defaults still cancel with exact released bytes", () => {
    const r = decideMembershipCancel({
      entitlements: paid, config: cfg(1000, 250),
      requestedAt: NOW, now: NOW,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tier_before).toBe("medium");
      expect(r.quota_before_bytes).toBe(1000);
      expect(r.quota_after_bytes).toBe(250);
      expect(r.released_bytes).toBe(750);
      expect(r.price).toBeNull();
    }
    const d = decideMembershipCancel({
      entitlements: { iot_connect: true }, requestedAt: NOW, now: NOW,
    });
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.released_bytes).toBeGreaterThan(0);
  });
});
