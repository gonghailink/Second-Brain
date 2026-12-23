import { describe, expect, it } from "vitest";
import { planGroupQuota } from "../../src/lib/group-quota-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import client from "../../public/js/membership-group-quota.js";

// 数值配置群数前端: 群数全可设置后, 普通档群数可被管理员调高,
// 标签/当前档/已建/可建状态必须随配置派生, 不能写死「单聊」,
// 也不能把英文 reason 露给用户或把零群额说成付费开通就有群。
describe("group quota frontend state follows configured values", () => {
  const cfg = (free: number, medium: number, advanced: number) => {
    const config = defaultTierConfig() as any;
    config.tiers.free.group_quota = free;
    config.tiers.medium.group_quota = medium;
    config.tiers.advanced.group_quota = advanced;
    return config;
  };

  it("basic retuned above zero: label, current marker, used/remaining derive", () => {
    const r = planGroupQuota({ groups_used: 1, config: cfg(2, 3, 20) }) as any;
    expect(r.tiers[0].label_zh).toBe("普通 · 2个群");
    const html = client.renderGroupQuota(r);
    expect(html).toContain("普通 2个群");
    expect(html).toContain("当前档");
    expect(html).toContain("已建 1 个");
    expect(html).toContain("还可建 1 个");
    expect(html).toContain("可以建群");
    expect(html).not.toContain("单聊");
    const lie = { ...r, tiers: r.tiers.map((t: any, i: number) => i === 0 ? { ...t, label_zh: "普通 · 单聊" } : t) };
    expect(() => client.validateGroupQuota(lie)).toThrow();
  });

  it("full and none states render Chinese, never the English reason", () => {
    const full = planGroupQuota({ iot_connect: true, groups_used: 3, config: cfg(0, 3, 20) }) as any;
    const fullHtml = client.renderGroupQuota(full);
    expect(fullHtml).toContain("群数量已满");
    expect(fullHtml).not.toContain("group_quota_full");
    const none = planGroupQuota({}) as any;
    const noneHtml = client.renderGroupQuota(none);
    expect(noneHtml).toContain("单聊");
    expect(noneHtml).toContain("当前档");
    expect(noneHtml).toContain("不能建群");
    expect(noneHtml).not.toContain("group_quota_none");
  });

  it("zero-quota paid tiers are not sold as group access", () => {
    const r = planGroupQuota({ iot_connect: true, config: cfg(0, 0, 0) }) as any;
    const html = client.renderGroupQuota(r);
    expect(html).toContain("暂无群额");
    expect(html).not.toContain("随便建");
  });
});
