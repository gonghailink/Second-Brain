import { describe, expect, it } from "vitest";
import { decideMembershipCancel } from "./membership-cancel-core";

const NOW = Date.UTC(2026, 11, 28);
const paid = { iot_connect: true, storage_expanded: true };

describe("member cancel own face", () => {
  it("inherited grants/role/config never impersonate declared state", () => {
    // Inherited entitlements: a free user nobody granted.
    const r1 = decideMembershipCancel({
      entitlements: Object.create(paid),
      requestedAt: NOW, now: NOW,
    });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toBe("already_free");

    // Whole input inherited: nothing declared, nothing cancels.
    const r2 = decideMembershipCancel(
      Object.create({ entitlements: paid, requestedAt: NOW, now: NOW }),
    );
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.reason).toBe("already_free");

    // Inherited admin role does not block a real paid cancel;
    // inherited stray sellable/price are ignored, price null.
    const input = Object.create({ role: "admin", sellable: 1, price: 999 });
    input.entitlements = paid;
    input.requestedAt = NOW;
    input.now = NOW;
    const r3 = decideMembershipCancel(input);
    expect(r3.ok).toBe(true);
    if (r3.ok) {
      expect(r3.tier_before).toBe("medium");
      expect(r3.price).toBeNull();
    }

    // Inherited config tiers/rows/quota impersonate admin
    // config: present-but-unverifiable config fails closed.
    for (const config of [
      Object.create({
        tiers: { medium: { storage_quota_bytes: 1000 }, free: { storage_quota_bytes: 250 } },
      }),
      { tiers: Object.create({
        medium: { storage_quota_bytes: 1000 }, free: { storage_quota_bytes: 250 },
      }) },
      { tiers: {
        medium: Object.create({ storage_quota_bytes: 1000 }),
        free: { storage_quota_bytes: 250 },
      } },
    ]) {
      const r = decideMembershipCancel({
        entitlements: paid, config: config as never,
        requestedAt: NOW, now: NOW,
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("tier_config_invalid");
    }
  });

  it("ghost keys refuse, throwing getters name, flipping reads once", () => {
    for (const input of [
      { entitlements: paid, sellable: 1, requestedAt: NOW, now: NOW },
      { entitlements: paid, price: 999, requestedAt: NOW, now: NOW },
      null, [], "cancel",
    ]) {
      const r = decideMembershipCancel(input as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("cancel_input_invalid");
      expect(r.price).toBeNull();
    }
    const nonEnum = { entitlements: paid, requestedAt: NOW, now: NOW };
    Object.defineProperty(nonEnum, "sellable", { value: 1 });
    expect(decideMembershipCancel(nonEnum as never).ok).toBe(false);
    const sym = { entitlements: paid, requestedAt: NOW, now: NOW };
    Object.defineProperty(sym, Symbol("sellable"), { value: 1, enumerable: true });
    expect(decideMembershipCancel(sym as never).ok).toBe(false);

    const throwing = { entitlements: paid, now: NOW };
    Object.defineProperty(throwing, "requestedAt", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    const rt = decideMembershipCancel(throwing as never);
    expect(rt.ok).toBe(false);
    if (!rt.ok) expect(rt.reason).toBe("cancel_input_invalid");

    // Flipping requestedAt: snapshot reads once, so the
    // retention clock is the first value, never a second.
    let reads = 0;
    const flipping = { entitlements: paid, now: NOW };
    Object.defineProperty(flipping, "requestedAt", {
      enumerable: true,
      get() { reads++; return reads === 1 ? NOW : NOW - 40 * 86_400_000; },
    });
    const rf = decideMembershipCancel(flipping as never);
    expect(reads).toBe(1);
    expect(rf.ok).toBe(true);
    if (rf.ok) {
      expect(rf.recoverable).toBe(true);
      expect(rf.recoverable_until).toBe(NOW + 30 * 86_400_000);
    }
  });

  it("quota sanity bound and clean producer shape still cancel", () => {
    const cfg = (medium: unknown, free: unknown) =>
      ({ tiers: { medium: { storage_quota_bytes: medium }, free: { storage_quota_bytes: free } } }) as never;
    // Corrupt 9e15 quota never lands in the cancel audit.
    const big = decideMembershipCancel({
      entitlements: paid, config: cfg(9e15, 10),
      requestedAt: NOW, now: NOW,
    });
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.reason).toBe("tier_config_invalid");

    const ok = decideMembershipCancel({
      role: "member", entitlements: { ...paid, virtual_shop: true },
      config: cfg(1000, 250), requestedAt: NOW, now: NOW,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.released_bytes).toBe(750);
      expect(ok.price).toBeNull();
    }
    const admin = decideMembershipCancel({
      role: "admin", entitlements: paid, requestedAt: NOW, now: NOW,
    });
    expect(admin.ok).toBe(false);
    if (!admin.ok) expect(admin.reason).toBe("admin_no_membership_to_cancel");
  });
});
