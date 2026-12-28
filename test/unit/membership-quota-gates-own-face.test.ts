import { describe, expect, it } from "vitest";
import { decideIotDeviceConnect } from "../../src/lib/iot-device-connect-gate-core";
import { decideDataSourceSelect } from "../../src/lib/data-source-quota-gate-core";
import { decideStorageWrite } from "../../src/lib/storage-quota-gate-core";
import {
  groupQuotasFromConfig, planGroupQuota,
} from "../../src/lib/group-quota-core";

const ent = { iot_connect: true, storage_expanded: true,
  data_interface: true };

describe("quota gates own face", () => {
  it("inherited role/entitlements/grants never impersonate a paid tier", () => {
    // Inherited admin role: reads absent, free tier governs.
    expect(decideIotDeviceConnect(
      Object.create({ role: "admin" }) as never))
      .toMatchObject({ allowed: false, tier: "free",
        reason: "device_quota_zero", price: null });
    // Inherited entitlements object and inherited switches.
    expect(decideStorageWrite(Object.assign(
      Object.create({ entitlements: ent }),
      { bytes_used: 5 * 1024 * 1024, write_bytes: 1 }) as never))
      .toMatchObject({ allowed: false, tier: "free",
        reason: "storage_quota_exceeded" });
    expect(decideDataSourceSelect({
      entitlements: Object.create(ent) as never,
      source_kind: "platform", sources_used: 0,
    })).toMatchObject({ allowed: false, tier: "free",
      reason: "source_quota_zero" });
    // Inherited group grants: basic single-chat, no creation.
    expect(planGroupQuota(Object.create(
      { admin: true, iot_connect: true, data_interface: true }) as never))
      .toMatchObject({ can_create: false, current_tier: "basic",
        quota: 0, price: null, purchasable: false });
    // Inherited stray sellable/price ignored, still price=null.
    expect(planGroupQuota(Object.assign(
      Object.create({ sellable: 1, price: 9 }),
      { iot_connect: true, data_interface: true, groups_used: 0 }) as never))
      .toMatchObject({ can_create: true, price: null });
  });

  it("ghost/hidden/symbol/array/throwing gate input refuses named", () => {
    const hidden: Record<string, unknown> = { entitlements: ent,
      devices_used: 0 };
    Object.defineProperty(hidden, "sellable",
      { value: 1, enumerable: false });
    const throwing = { entitlements: ent,
      get devices_used() { throw new Error("boom"); } };
    for (const bad of [
      { entitlements: ent, devices_used: 0, sellable: 1 },
      hidden, throwing,
      { entitlements: ent, devices_used: 0, [Symbol("x")]: 1 },
      [] as never,
    ]) {
      expect(decideIotDeviceConnect(bad as never))
        .toMatchObject({ allowed: false,
          reason: "quota_config_invalid", price: null });
    }
    expect(decideStorageWrite({ entitlements: ent, bytes_used: 0,
      write_bytes: 1, price: 9 } as never))
      .toMatchObject({ allowed: false,
        reason: "quota_config_invalid" });
    expect(decideDataSourceSelect({ entitlements: ent,
      source_kind: "own", sources_used: 0, sellable: 1 } as never))
      .toMatchObject({ allowed: false,
        reason: "quota_config_invalid" });
    expect(planGroupQuota({ admin: true, sellable: 1 } as never))
      .toMatchObject({ can_create: false, quota: 0,
        reason: "quota_input_invalid", price: null });
    expect(planGroupQuota([] as never))
      .toMatchObject({ can_create: false,
        reason: "quota_input_invalid" });
  });

  it("inherited config tiers/row/field never impersonate the retune; flipping reads once", () => {
    const row = { iot_device_quota: 99 };
    const inheritedField = { tiers: { free: Object.create(row),
      entry: row, medium: row, advanced: row } };
    expect(decideIotDeviceConnect({ entitlements: {},
      devices_used: 0, config: inheritedField as never }))
      .toMatchObject({ allowed: false,
        reason: "quota_config_invalid" });
    const inheritedTiers = Object.create({ tiers: {
      free: row, entry: row, medium: row, advanced: row } });
    expect(groupQuotasFromConfig(inheritedTiers as never))
      .toEqual({ basic: 0, medium: 0, advanced: 0 });
    // Flipping devices_used: snapshot reads exactly once.
    let reads = 0;
    const flipping = { entitlements: ent,
      get devices_used() { reads++; return reads === 1 ? 0 : 999; } };
    expect(decideIotDeviceConnect(flipping as never).allowed)
      .toBe(true);
    expect(reads).toBe(1);
    // Flipping group config version: read once, echoed once.
    let vReads = 0;
    const cfg = { tiers: {
        free: { group_quota: 0 }, entry: { group_quota: 0 },
        medium: { group_quota: 1 }, advanced: { group_quota: 10 } },
      get version() { vReads++; return vReads === 1 ? 7 : 8; } };
    const r = planGroupQuota({ admin: true, groups_used: 0,
      config: cfg as never, config_source: "stored" }) as never as
      { config_version: number; can_create: boolean };
    expect(r.config_version).toBe(7);
    expect(r.can_create).toBe(true);
    expect(vReads).toBe(1);
  });

  it("clean producer shapes still pass on every gate", () => {
    expect(decideIotDeviceConnect({ role: "admin",
      entitlements: ent, devices_used: 1 }).allowed).toBe(true);
    expect(decideDataSourceSelect({ entitlements: ent,
      source_kind: "platform", sources_used: 0 }).allowed).toBe(true);
    expect(decideStorageWrite({ entitlements: ent,
      bytes_used: 0, write_bytes: 1 }).allowed).toBe(true);
    expect(planGroupQuota({ iot_connect: true,
      data_interface: true, groups_used: 0 }))
      .toMatchObject({ can_create: true, quota: 10, price: null });
    expect(groupQuotasFromConfig(null))
      .toEqual({ basic: 0, medium: 1, advanced: 10 });
  });
});
