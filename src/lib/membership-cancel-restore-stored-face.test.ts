import { describe, expect, it } from "vitest";
import { decideMembershipRestore } from "./membership-cancel-restore-core";

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const allowed = ["iot_connect", "storage_expanded"];
const cancel = (recoverable_until: unknown, extra: object = {}) => ({
  tier_before: "medium",
  revoked_features: ["iot_connect", "storage_expanded"],
  recoverable_until,
  ...extra,
});

describe("member cancel-restore stored face", () => {
  it("far-future stored deadline never restores forever", () => {
    for (const until of [
      "9999-12-31T00:00:00.000Z",
      new Date(T0 + 31 * DAY).toISOString(), // beyond 30d producer window
      new Date(T0 + 365 * DAY).toISOString(),
    ]) {
      expect(decideMembershipRestore({
        cancel: cancel(until), allowedFeatures: allowed, now: T0,
      })).toMatchObject({ ok: false, reason: "cancel_record_invalid", price: null });
    }
  });

  it("lenient/malformed deadline forms are unverifiable", () => {
    for (const until of [
      "Jan 1 9999",
      "2027/01/01",
      "2027-01-01",
      "2027-01-01T00:00:00", // no timezone
      "2027-02-30T00:00:00.000Z", // impossible day
      "2027-01-01T00:00:00.000Z\ud800",
      T0 + 30 * DAY,
      null,
    ]) {
      expect(decideMembershipRestore({
        cancel: cancel(until), allowedFeatures: allowed, now: T0,
      })).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
    }
  });

  it("oversized revoked list and corrupt quota fail closed", () => {
    expect(decideMembershipRestore({
      cancel: cancel(new Date(T0 + 30 * DAY).toISOString(), {
        revoked_features: ["iot_connect", ...Array(100).fill("storage_expanded")],
      }),
      allowedFeatures: allowed, now: T0,
    })).toMatchObject({ ok: false, reason: "cancel_record_invalid" });

    const badConfig = {
      tiers: {
        free: { storage_quota_bytes: 4 * 1024 * 1024 },
        medium: { storage_quota_bytes: Number.NaN },
      },
    } as never;
    expect(decideMembershipRestore({
      cancel: cancel(new Date(T0 + 30 * DAY).toISOString()),
      allowedFeatures: allowed, config: badConfig, now: T0,
    })).toMatchObject({ ok: false, reason: "cancel_record_invalid", price: null });
  });

  it("producer-shaped record still restores; past deadline still expired", () => {
    const ok: any = decideMembershipRestore({
      cancel: cancel(new Date(T0 + 30 * DAY).toISOString()),
      allowedFeatures: allowed, now: T0 + DAY,
    });
    expect(ok.ok).toBe(true);
    expect(ok.tier_after).toBe("medium");
    expect(ok.restored_features).toEqual(allowed);
    expect(ok.price).toBeNull();

    // Offset form of the same instant is producer-acceptable ISO.
    const offset: any = decideMembershipRestore({
      cancel: cancel("2027-02-14T08:00:00+08:00"),
      allowedFeatures: allowed, now: T0,
    });
    expect(offset.ok).toBe(true);

    expect(decideMembershipRestore({
      cancel: cancel(new Date(T0 + 30 * DAY).toISOString()),
      allowedFeatures: allowed, now: T0 + 30 * DAY,
    })).toMatchObject({ ok: false, reason: "recovery_window_expired" });
  });
});
