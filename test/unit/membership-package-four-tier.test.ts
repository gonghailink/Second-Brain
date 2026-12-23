import { describe, expect, it } from "vitest";
import { planPackageFourTier } from "../../src/lib/package-four-tier-core";
import { planTierPricingTable } from "../../src/lib/tier-pricing-table-core";
import { planPackageDetails } from "../../src/lib/package-details-core";
// @ts-ignore client js
import client from "../../public/js/membership-tier-pricing-table.js";

const MiB = 1024 * 1024;
describe("package four tiers (掌舵人 2026-12-23 最新四档, price=null)", () => {
  it("free/entry/medium/advanced with audience, capacity, devices, groups, data", () => {
    const r = planPackageFourTier() as any;
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.sellable).toBe(0);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(r.tiers.map((t: any) => t.label_zh)).toEqual(["免费档", "入门档", "中级档", "高级档"]);
    expect(r.tiers.map((t: any) => t.audience_zh)).toEqual(["普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商"]);
    expect(r.tiers.map((t: any) => t.storage_quota_bytes)).toEqual([4 * MiB, 300 * MiB, 1024 * MiB, 10 * 1024 * MiB]);
    expect(r.tiers.map((t: any) => t.iot_device_quota)).toEqual([0, 2, 5, 100]);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 0, 1, 10]);
    const [, e, m, a] = r.tiers;
    expect(e.data).toMatchObject({ mode: "choose_one_source", source_quota: 1 });
    expect(m.data).toMatchObject({ mode: "iot_data_selective_single_buy", selective_single_buy: true });
    expect(a.data).toMatchObject({ mode: "all_data_by_category_single_buy_api", selective_single_buy: true, api: true });
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); expect(t.anchor_is_final_price).toBe(false); }
  });
  it("higher tier is superset of all lower functions", () => {
    const r = planPackageFourTier() as any;
    for (let i = 1; i < 4; i++)
      for (const f of r.tiers[i - 1].features) expect(r.tiers[i].features).toContain(f);
    expect(r.superset_rule).toBe(true);
  });
  it("wired into pricing table + details device quota aligned 0/2/5/100", () => {
    const table = planTierPricingTable() as any;
    expect(table.four_tiers.tiers.map((t: any) => t.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    const d = planPackageDetails() as any;
    expect(d.items.find((i: any) => i.key === "iot_device_count").devices)
      .toEqual({ free: 0, entry: 2, medium: 5, advanced: 100 });
  });
  it("frontend validates + renders four tiers, drift fail-closed", () => {
    const table = planTierPricingTable() as any;
    const html = client.renderTierPricingTable(table);
    for (const s of ["免费档", "入门档", "中级档", "高级档", "300M", "入门开发者", "厂商", "价格待定"])
      expect(html).toContain(s);
    const bad = JSON.parse(JSON.stringify(table));
    bad.four_tiers.tiers[2].iot_device_quota = 10;
    expect(() => client.validateTierPricingTable(bad)).toThrow();
  });
});
