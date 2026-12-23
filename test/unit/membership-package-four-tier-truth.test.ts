import { describe, expect, it } from "vitest";
import {
  PACKAGE_FOUR_TIER_QUOTAS,
  planPackageFourTier,
} from "../../src/lib/package-four-tier-core";
import { planPackageDetails } from "../../src/lib/package-details-core";
import { GROUP_QUOTAS } from "../../src/lib/group-quota-core";
import { planTencentTierFusion } from "../../src/lib/tencent-tier-fusion-core";
import { planTierPricingTable } from "../../src/lib/tier-pricing-table-core";

const MiB = 1024 * 1024;
// 四档单一真相: every consumer face derives storage / device /
// group quotas from PACKAGE_FOUR_TIER_QUOTAS instead of hardcoding
// its own copy, so a quota change lands in exactly one place.
describe("package four-tier single truth (price=null)", () => {
  it("canonical quotas are free4M/entry300M/medium1G/advanced10G, devices 0/2/5/100, groups 0/0/1/10", () => {
    const q = PACKAGE_FOUR_TIER_QUOTAS as any;
    expect([q.free, q.entry, q.medium, q.advanced].map((x: any) => x.storage_quota_bytes))
      .toEqual([4 * MiB, 300 * MiB, 1024 * MiB, 10 * 1024 * MiB]);
    expect([q.free, q.entry, q.medium, q.advanced].map((x: any) => x.iot_device_quota))
      .toEqual([0, 2, 5, 100]);
    expect([q.free, q.entry, q.medium, q.advanced].map((x: any) => x.group_quota))
      .toEqual([0, 0, 1, 10]);
    const plan = planPackageFourTier() as any;
    for (const t of plan.tiers) {
      expect(t.storage_quota_bytes).toBe(q[t.tier].storage_quota_bytes);
      expect(t.iot_device_quota).toBe(q[t.tier].iot_device_quota);
      expect(t.group_quota).toBe(q[t.tier].group_quota);
      expect(t.price).toBeNull();
    }
    expect(plan.price).toBeNull(); expect(plan.sellable).toBe(0);
  });
  it("details + group quota derive from canonical quotas", () => {
    const q = PACKAGE_FOUR_TIER_QUOTAS as any;
    const d = planPackageDetails() as any;
    expect(d.items.find((i: any) => i.key === "iot_device_count").devices).toEqual({
      free: q.free.iot_device_quota, entry: q.entry.iot_device_quota,
      medium: q.medium.iot_device_quota, advanced: q.advanced.iot_device_quota,
    });
    expect(d.items.find((i: any) => i.key === "free_abuse_control").storage_cap_mib)
      .toBe(q.free.storage_quota_bytes / MiB);
    expect(GROUP_QUOTAS).toEqual({
      basic: q.free.group_quota, medium: q.medium.group_quota,
      advanced: q.advanced.group_quota,
    });
  });
  it("tencent fusion + legacy pricing tiers derive storage/groups from canonical quotas", () => {
    const q = PACKAGE_FOUR_TIER_QUOTAS as any;
    const fusion = planTencentTierFusion({}) as any;
    expect(fusion.tiers.map((t: any) => t.storage_bytes)).toEqual([
      q.free.storage_quota_bytes, q.medium.storage_quota_bytes, q.advanced.storage_quota_bytes,
    ]);
    const table = planTierPricingTable() as any;
    expect(table.tiers.map((t: any) => t.storage_quota_bytes)).toEqual([
      q.free.storage_quota_bytes, q.medium.storage_quota_bytes, q.advanced.storage_quota_bytes,
    ]);
    expect(table.tiers.map((t: any) => t.group_quota)).toEqual([
      q.free.group_quota, q.medium.group_quota, q.advanced.group_quota,
    ]);
    expect(table.price).toBeNull(); expect(fusion.price).toBeNull();
  });
});
