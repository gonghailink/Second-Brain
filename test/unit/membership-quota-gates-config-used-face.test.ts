import { describe, expect, it } from "vitest";
import { decideIotDeviceConnect } from "../../src/lib/iot-device-connect-gate-core";
import { decideDataSourceSelect } from "../../src/lib/data-source-quota-gate-core";
import { decideStorageWrite } from "../../src/lib/storage-quota-gate-core";
import {
  groupQuotasFromConfig, planGroupQuota,
} from "../../src/lib/group-quota-core";

const cfg = (field: string, v: unknown) => ({
  tiers: {
    free: { [field]: v }, entry: { [field]: v },
    medium: { [field]: v }, advanced: { [field]: v },
  },
}) as never;
const ent = { iot_connect: true, storage_expanded: true,
  data_interface: true };

describe("quota gates config/used face", () => {
  it("corrupt config quota refuses named on every gate, never crashes or waves through", () => {
    for (const bad of [NaN, "5", -1, 1.5, Infinity, undefined]) {
      expect(decideIotDeviceConnect({ entitlements: ent,
        devices_used: 0, config: cfg("iot_device_quota", bad) }))
        .toMatchObject({ allowed: false,
          reason: "quota_config_invalid", price: null });
      expect(decideDataSourceSelect({ entitlements: ent,
        source_kind: "platform", sources_used: 0,
        config: cfg("data_source_quota", bad) }))
        .toMatchObject({ allowed: false,
          reason: "quota_config_invalid", price: null });
      expect(decideStorageWrite({ entitlements: ent,
        bytes_used: 0, write_bytes: 1,
        config: cfg("storage_quota_bytes", bad) }))
        .toMatchObject({ allowed: false,
          reason: "quota_config_invalid", price: null });
      expect(groupQuotasFromConfig(cfg("group_quota", bad)))
        .toEqual({ basic: 0, medium: 0, advanced: 0 });
    }
    // Partial config missing the tier row: refuse, not crash.
    expect(decideIotDeviceConnect({ entitlements: ent,
      devices_used: 0, config: { tiers: {} } as never }).allowed)
      .toBe(false);
    expect(planGroupQuota({ iot_connect: true, data_interface: true,
      groups_used: 0, config: cfg("group_quota", NaN) }))
      .toMatchObject({ can_create: false, quota: 0, price: null });
  });

  it("corrupt used count refuses instead of resetting to full quota", () => {
    for (const bad of [-1, NaN, "3", 1.5, Infinity, null]) {
      expect(decideIotDeviceConnect({ entitlements: ent,
        devices_used: bad as never }))
        .toMatchObject({ allowed: false, reason: "quota_used_invalid" });
      expect(decideDataSourceSelect({ entitlements: ent,
        source_kind: "own", sources_used: bad as never }))
        .toMatchObject({ allowed: false, reason: "quota_used_invalid" });
      expect(decideStorageWrite({ entitlements: ent,
        bytes_used: bad as never, write_bytes: 1 }))
        .toMatchObject({ allowed: false, reason: "quota_used_invalid" });
      expect(planGroupQuota({ iot_connect: true,
        data_interface: true, groups_used: bad as never }))
        .toMatchObject({ can_create: false,
          reason: "quota_used_invalid" });
    }
  });

  it("producer-shape values still pass; null data quota stays unlimited", () => {
    expect(decideIotDeviceConnect({ entitlements: ent,
      devices_used: 1, config: cfg("iot_device_quota", 5) }).allowed)
      .toBe(true);
    expect(decideDataSourceSelect({ entitlements: ent,
      source_kind: "platform", sources_used: 99,
      config: cfg("data_source_quota", null) }))
      .toMatchObject({ allowed: true, quota: null,
        remaining_after: null });
    expect(decideStorageWrite({ entitlements: {},
      bytes_used: 0, write_bytes: 1 }).allowed).toBe(true);
    expect(planGroupQuota({ iot_connect: true,
      data_interface: true, groups_used: 0 }).can_create).toBe(true);
    // Corrupt entitlements shape fails closed, not free-tier.
    expect(decideStorageWrite({ entitlements: [] as never,
      bytes_used: 0, write_bytes: 1 }))
      .toMatchObject({ allowed: false,
        reason: "quota_config_invalid" });
  });
});
