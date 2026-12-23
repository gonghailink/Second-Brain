import { describe, expect, it } from "vitest";
import { decideStorageWrite } from "../../src/lib/storage-quota-gate-core";

const MiB = 1024 * 1024;
describe("storage quota gate", () => {
  it("free 4MiB default, over refuses named", () => {
    const ok = decideStorageWrite({ entitlements: {}, bytes_used: 0, write_bytes: 4 * MiB });
    expect(ok.allowed).toBe(true); expect(ok.quota_bytes).toBe(4 * MiB);
    const over = decideStorageWrite({ entitlements: {}, bytes_used: 4 * MiB, write_bytes: 1 });
    expect(over.allowed).toBe(false); expect(over.reason).toBe("storage_quota_exceeded");
  });
  it("tiers 300M/1G/10G from entitlements, admin advanced", () => {
    expect(decideStorageWrite({ entitlements: { iot_connect: true }, bytes_used: 0, write_bytes: 1 }).quota_bytes).toBe(300 * MiB);
    expect(decideStorageWrite({ entitlements: { iot_connect: true, storage_expanded: true }, bytes_used: 0, write_bytes: 1 }).quota_bytes).toBe(1024 * MiB);
    expect(decideStorageWrite({ entitlements: { iot_connect: true, data_interface: true }, bytes_used: 0, write_bytes: 1 }).quota_bytes).toBe(10 * 1024 * MiB);
    expect(decideStorageWrite({ role: "admin", entitlements: {}, bytes_used: 0, write_bytes: 1 }).tier).toBe("advanced");
  });
  it("near-full >=90% allowed but named slowdown", () => {
    const v = decideStorageWrite({ entitlements: {}, bytes_used: 3 * MiB, write_bytes: MiB });
    expect(v.allowed).toBe(true); expect(v.throttled).toBe(true);
    expect(v.reason).toBe("storage_quota_near_full_slowdown");
  });
  it("invalid write bytes and non-boolean grants fail closed", () => {
    for (const w of [0, -1, 1.5, "x", NaN]) {
      const v = decideStorageWrite({ entitlements: {}, bytes_used: 0, write_bytes: w });
      expect(v.allowed).toBe(false); expect(v.reason).toBe("invalid_write_bytes");
    }
    const v = decideStorageWrite({ entitlements: { iot_connect: "yes" }, bytes_used: 0, write_bytes: 1 });
    expect(v.tier).toBe("free");
  });
  it("config quota overrides default (改数值不发版)", () => {
    const config = { tiers: { free: { storage_quota_bytes: 10 }, entry: { storage_quota_bytes: 20 }, medium: { storage_quota_bytes: 30 }, advanced: { storage_quota_bytes: 40 } } } as never;
    const v = decideStorageWrite({ entitlements: {}, bytes_used: 9, write_bytes: 2, config });
    expect(v.quota_bytes).toBe(10); expect(v.allowed).toBe(false);
  });
  it("price null", () => {
    expect(decideStorageWrite({ entitlements: {}, bytes_used: 0, write_bytes: 1 }).price).toBeNull();
  });
});
