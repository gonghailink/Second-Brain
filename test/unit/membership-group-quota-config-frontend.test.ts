import { describe, expect, it } from "vitest";
import { planGroupQuota } from "../../src/lib/group-quota-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import client from "../../public/js/membership-group-quota.js";

// 数值配置储存群数: backend group_quota already derives from the
// admin-persisted tier config; the frontend must not pin 0/1/10,
// else an admin retune (medium 1->3, advanced 10->20) makes the
// whole face throw. Shape + superset monotonicity + label derived.
describe("group quota frontend follows admin-configured values", () => {
  const retuned = () => {
    const config = defaultTierConfig() as any;
    config.tiers.medium.group_quota = 3;
    config.tiers.advanced.group_quota = 20;
    return planGroupQuota({ iot_connect: true, groups_used: 1, config }) as any;
  };

  it("retuned quotas validate and render the configured numbers", () => {
    const r = retuned();
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 3, 20]);
    expect(r.quota).toBe(3);
    const html = client.renderGroupQuota(r);
    expect(html).toContain("中等 3个群");
    expect(html).toContain("高级 20个群");
    expect(html).toContain("2 个");
  });

  it("broken monotonicity / label lie / quota mismatch fail closed", () => {
    const r = retuned();
    const shrink = { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, group_quota: 2, label_zh: "高级 · 2个群" } : t) };
    expect(() => client.validateGroupQuota(shrink)).toThrow();
    const labelLie = { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, label_zh: "中等 · 99个群" } : t) };
    expect(() => client.validateGroupQuota(labelLie)).toThrow();
    expect(() => client.validateGroupQuota({ ...r, quota: 99, remaining: 98 })).toThrow();
    expect(() => client.validateGroupQuota({ ...r, groups_used: 1.5, remaining: 1.5 })).toThrow();
  });
});
