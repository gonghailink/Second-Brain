import { describe, expect, it } from "vitest";
import { planPackageAlignment } from "../../src/lib/package-alignment-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-alignment.js";
describe("套餐四档单一真相进对齐验收面 (price=null)", () => {
  it("对齐面四档: 免费4M/入门300M2台/中级1G5台1群/高级10G100台10群", () => {
    const r = planPackageAlignment() as any;
    expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(r.tiers.map((t: any) => t.storage_label)).toEqual(["4M", "300M", "1G", "10G"]);
    expect(r.tiers.map((t: any) => t.iot_device_quota)).toEqual([0, 2, 5, 100]);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 0, 1, 10]);
    expect(r.tiers.map((t: any) => t.audience_zh)).toEqual(["普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商"]);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.checks.map((c: any) => c.name)).toContain("four_tiers_single_truth");
    expect(r.checks.map((c: any) => c.name)).toContain("superset_rule");
    expect(r.checks.map((c: any) => c.name)).toContain("data_selective_single_buy");
  });
  it("前端精确校验四档 fail-closed + 渲染入门档", () => {
    const r = planPackageAlignment() as any;
    const html = client.renderPackageAlignment(r);
    expect(html).toContain("入门档"); expect(html).toContain("300M"); expect(html).toContain("四档");
    const bad = JSON.parse(JSON.stringify(r)); bad.tiers[1].iot_device_quota = 10;
    expect(() => client.validatePackageAlignment(bad)).toThrow();
    const bad2 = JSON.parse(JSON.stringify(r)); bad2.tiers = bad2.tiers.slice(0, 3);
    expect(() => client.validatePackageAlignment(bad2)).toThrow();
  });
});
describe("四档对齐验收直核自动分档+灵活定价 (price=null)", () => {
  it("注册自动免费/付费自动升级/灵活定价四档默认空价进对齐核", () => {
    const r = planPackageAlignment() as any;
    const names = r.checks.map((c: any) => c.name);
    expect(names).toContain("auto_tier_register_free_paid_upgrade");
    expect(names).toContain("flexible_pricing_four_tiers_unset");
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const html = client.renderPackageAlignment(r);
    expect(html).toContain("注册自动免费付费自动升级");
    expect(html).toContain("灵活定价四档未设置");
    const bad = JSON.parse(JSON.stringify(r));
    bad.checks = bad.checks.filter((c: any) => c.name !== "auto_tier_register_free_paid_upgrade");
    expect(() => client.validatePackageAlignment(bad)).toThrow();
  });
});
