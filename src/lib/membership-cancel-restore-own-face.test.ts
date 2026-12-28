import { describe, expect, it } from "vitest";
import { decideMembershipRestore } from "./membership-cancel-restore-core";

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const allowed = ["iot_connect", "storage_expanded"];
const until = new Date(T0 + 30 * DAY).toISOString();
const cleanCancel = () => ({
  tier_before: "medium",
  tier_after: "free",
  revoked_features: ["iot_connect", "storage_expanded"],
  recoverable_until: until,
  data_deleted: false,
  price: null,
});
const clean = () => ({
  role: "member",
  cancel: cleanCancel(),
  allowedFeatures: allowed,
  now: T0,
});

describe("member cancel-restore own face", () => {
  it("inherited cancel/role/config never impersonate a restore", () => {
    // Whole cancel record inherited: nobody wrote this cancel.
    expect(decideMembershipRestore({
      role: "member",
      cancel: Object.create(cleanCancel()),
      allowedFeatures: allowed, now: T0,
    } as never)).toMatchObject({ ok: false, reason: "cancel_record_invalid", price: null });
    // Inherited fields on an own shell read absent.
    const shell: any = { tier_after: "free" };
    Object.setPrototypeOf(shell, cleanCancel());
    expect(decideMembershipRestore({
      cancel: shell, allowedFeatures: allowed, now: T0,
    } as never)).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
    // Inherited admin role does not block a real restore.
    const inheritedAdmin: any = { cancel: cleanCancel(), allowedFeatures: allowed, now: T0 };
    Object.setPrototypeOf(inheritedAdmin, { role: "admin" });
    expect(decideMembershipRestore(inheritedAdmin))
      .toMatchObject({ ok: true, tier_after: "medium", price: null });
    // Inherited config tiers/quota is not an admin setting:
    // present-but-unverifiable config fails closed, no
    // silent fallback to defaults.
    const inheritedConfig = Object.create({
      tiers: {
        free: { storage_quota_bytes: 4 * 1024 * 1024 },
        medium: { storage_quota_bytes: 1024 ** 3 },
      },
    });
    expect(decideMembershipRestore({
      ...clean(), config: inheritedConfig,
    } as never)).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
    // Inherited stray sellable/price on the prototype is
    // ignored; the restore still lands price=null.
    const stray: any = clean();
    Object.setPrototypeOf(stray, { sellable: 1, price: 999 });
    expect(decideMembershipRestore(stray))
      .toMatchObject({ ok: true, tier_after: "medium", price: null });
  });

  it("ghost keys, array shapes and throwing getters fail closed named", () => {
    for (const bad of [
      { ...clean(), sellable: 1 },
      { ...clean(), price: 999 },
      Object.assign(clean(), { [Symbol("sellable")]: 1 }),
      (() => { const o: any = clean();
        Object.defineProperty(o, "sellable", { value: 1 }); return o; })(),
      null, [], "restore",
      { ...clean(), cancel: Object.assign([], cleanCancel()) },
      { ...clean(), allowedFeatures: "iot_connect" },
      { ...clean(), allowedFeatures: [...allowed, ...Array(300).fill("x")] },
    ]) {
      expect(decideMembershipRestore(bad as never))
        .toMatchObject({ ok: false, reason: "cancel_record_invalid", price: null });
    }
    const throwingCancel: any = cleanCancel();
    Object.defineProperty(throwingCancel, "tier_before", {
      enumerable: true, get() { throw new Error("boom"); },
    });
    expect(decideMembershipRestore({
      cancel: throwingCancel, allowedFeatures: allowed, now: T0,
    } as never)).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
    const throwingInput: any = { cancel: cleanCancel(), allowedFeatures: allowed };
    Object.defineProperty(throwingInput, "now", {
      enumerable: true, get() { throw new Error("boom"); },
    });
    expect(decideMembershipRestore(throwingInput))
      .toMatchObject({ ok: false, reason: "cancel_record_invalid" });
  });

  it("flipping getters read once; polluted quota rejected; clean shape restores", () => {
    // now flips from inside the window to past the deadline:
    // read once, the decision uses the first clock only.
    let nowReads = 0;
    const flipping: any = { cancel: cleanCancel(), allowedFeatures: allowed };
    Object.defineProperty(flipping, "now", {
      enumerable: true,
      get() { nowReads++; return nowReads === 1 ? T0 : T0 + 31 * DAY; },
    });
    expect(decideMembershipRestore(flipping))
      .toMatchObject({ ok: true, tier_after: "medium" });
    expect(nowReads).toBe(1);
    // tier_before flips paid -> free: read once.
    let tierReads = 0;
    const flippingCancel: any = cleanCancel();
    Object.defineProperty(flippingCancel, "tier_before", {
      enumerable: true,
      get() { tierReads++; return tierReads === 1 ? "medium" : "free"; },
    });
    expect(decideMembershipRestore({
      cancel: flippingCancel, allowedFeatures: allowed, now: T0,
    } as never)).toMatchObject({ ok: true, tier_after: "medium" });
    expect(tierReads).toBe(1);
    // 9e15 quota is not released space; 1TiB bound inclusive.
    const quotaConfig = (medium: number) => ({
      tiers: {
        free: { storage_quota_bytes: 4 * 1024 * 1024 },
        medium: { storage_quota_bytes: medium },
      },
    }) as never;
    expect(decideMembershipRestore({
      ...clean(), config: quotaConfig(9e15),
    })).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
    expect(decideMembershipRestore({
      ...clean(), config: quotaConfig(1024 ** 4),
    })).toMatchObject({ ok: true, quota_after_bytes: 1024 ** 4, price: null });
    // Clean producer shape (extra own payload keys included)
    // restores with defaults; real admin still refused named.
    expect(decideMembershipRestore(clean())).toMatchObject({
      ok: true, tier_after: "medium",
      restored_features: allowed, price: null,
    });
    expect(decideMembershipRestore({ ...clean(), role: "admin" }))
      .toMatchObject({ ok: false, reason: "admin_no_membership_to_restore" });
    expect(decideMembershipRestore({ role: "member", cancel: null, now: T0 }))
      .toMatchObject({ ok: false, reason: "no_cancel_to_restore" });
  });
});
