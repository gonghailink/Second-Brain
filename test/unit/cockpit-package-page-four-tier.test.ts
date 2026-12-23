import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

describe("cockpit package page four-tier config face", () => {
  it("shows four tiers free/entry/medium/advanced with default values", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(p.cards.map((c: any) => c.iot_device_quota)).toEqual([0, 2, 5, 100]);
    expect(p.cards.map((c: any) => c.group_quota)).toEqual([0, 0, 1, 10]);
    expect(p.cards[1].capacity_label).toBe("300 MB");
    expect(p.current_tier).toBe("free");
    expect(p.cards.filter((c: any) => c.is_current)).toHaveLength(1);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.cards.every((c: any) => c.price === null && c.purchasable === false)).toBe(true);
  });

  it("values follow admin config, not hardcoded", () => {
    const set = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true,
      field: "medium:iot_device_quota", value: 8,
      actor: "admin", reason: "test", at: "2026-12-23T16:50:00+08:00",
    });
    if (!set.ok) throw new Error(set.reason);
    const cfg = set.config;
    const p: any = planPackagePage({ config: cfg } as any);
    expect(p.cards[2].iot_device_quota).toBe(8);
    expect(p.config_valid).toBe(true);
  });

  it("capacity label exact for admin-set non-round bytes, same as numeric face", () => {
    let cfg = defaultTierConfig();
    for (const [field, value] of [
      ["entry:storage_quota_bytes", 300 * 1024 * 1024 + 12345],
      ["medium:storage_quota_bytes", 1025 * 1024 * 1024],
    ] as const) {
      const set = adminSetTierValue(cfg, {
        actor_is_admin: true, field, value,
        actor: "admin", reason: "test", at: "2026-12-23T16:57:00+08:00",
      });
      if (!set.ok) throw new Error(set.reason);
      cfg = set.config;
    }
    const p: any = planPackagePage({ config: cfg } as any);
    // Not "300.011... MB" / "1.0009765625 GB": admin-set bytes
    // show exactly, matching cockpit numeric face labels.
    expect(p.cards[1].capacity_label).toBe(`${300 * 1024 * 1024 + 12345} 字节`);
    expect(p.cards[2].capacity_label).toBe("1025 MB");
    expect(p.cards[0].capacity_label).toBe("4 MB");
    expect(p.cards[3].capacity_label).toBe("10 GB");
    expect(p.price).toBeNull();
  });

  it("frontend validates shape, values not pinned (改数值不发版)", () => {
    const js = readFileSync("public/js/membership-package-page.js", "utf8");
    expect(js).toContain('"entry"');
    expect(js).not.toContain("300 * 1024 * 1024");
    expect(js).not.toContain('"ordinary"');
  });

  it("frontend renders audience and data-source quota per tier", () => {
    const page: any = planPackagePage();
    const html = client.renderPackagePage(page);
    for (const c of page.cards) expect(html).toContain(c.audience_zh);
    expect(html).toContain("数据源1个");
    expect(html).toContain("数据源选择性单独购买");
    const drift = JSON.parse(JSON.stringify(page));
    drift.cards[1].data_source_quota = 99;
    drift.cards[2].data_source_quota = 1;
    expect(() => client.renderPackagePage(drift)).toThrow();
    const noAudience = JSON.parse(JSON.stringify(page));
    noAudience.cards[2].audience_zh = "";
    expect(() => client.renderPackagePage(noAudience)).toThrow();
  });

  it("frontend capLabel exact: admin-set non-round/1025MB renders, tampered label rejected", () => {
    let cfg = defaultTierConfig();
    for (const [field, value] of [
      ["entry:storage_quota_bytes", 300 * 1024 * 1024 + 12345],
      ["medium:storage_quota_bytes", 1025 * 1024 * 1024],
    ] as const) {
      const set = adminSetTierValue(cfg, {
        actor_is_admin: true, field, value,
        actor: "admin", reason: "test", at: "2026-12-23T17:10:00+08:00",
      });
      if (!set.ok) throw new Error(set.reason);
      cfg = set.config;
    }
    const page: any = planPackagePage({ config: cfg } as any);
    const html = client.renderPackagePage(page);
    expect(html).toContain(`${300 * 1024 * 1024 + 12345} 字节`);
    expect(html).toContain("1025 MB");
    expect(html).not.toContain("1.0009765625 GB");
    const drift = JSON.parse(JSON.stringify(page));
    drift.cards[2].capacity_label = "1.0009765625 GB";
    expect(() => client.renderPackagePage(drift)).toThrow();
  });

  it("pins audience per tier and data-source quota semantics, count not pinned", () => {
    const page: any = planPackagePage();
    const html = client.renderPackagePage(page);
    // Free tier: headline shallow, no data interface — never 数据源0个.
    expect(html).toContain("数据头条浅层");
    expect(html).not.toContain("数据源0个");
    expect(html).toContain("全部数据");
    const clone = () => JSON.parse(JSON.stringify(page));
    // Audience / label swapped between tiers must fail closed.
    const swapped = clone();
    [swapped.cards[2].audience_zh, swapped.cards[3].audience_zh] =
      [swapped.cards[3].audience_zh, swapped.cards[2].audience_zh];
    expect(() => client.renderPackagePage(swapped)).toThrow();
    const relabelled = clone();
    relabelled.cards[0].label_zh = "高级档";
    expect(() => client.renderPackagePage(relabelled)).toThrow();
    // Data-source quota must match the tier's data mode:
    // free exactly 0, entry a positive count, null=unlimited
    // only medium/advanced and monotonic with null=infinity.
    for (const mutate of [
      (p: any) => { p.cards[0].data_source_quota = 1; },
      (p: any) => { p.cards[0].data_source_quota = null; },
      (p: any) => { p.cards[1].data_source_quota = 0; },
      (p: any) => { p.cards[1].data_source_quota = null; },
      (p: any) => { p.cards[3].data_source_quota = 0; },
      (p: any) => { p.cards[2].data_source_quota = 5; p.cards[3].data_source_quota = 3; },
    ]) {
      const bad = clone();
      mutate(bad);
      expect(() => client.renderPackagePage(bad)).toThrow();
    }
    // Admin raising entry source count renders without release.
    const raised = clone();
    raised.cards[1].data_source_quota = 3;
    raised.cards[1].data_line_zh = "数据源3个";
    raised.cards[1].quota_line_zh = "300 MB · 2台设备 · 0个群 · 数据源3个";
    raised.cards[1].vs_current_line_zh = "比当前多：容量+296 MB · 设备+2台 · 群+0个 · 数据源+3个 · 新增功能：万物互联";
    expect(client.renderPackagePage(raised)).toContain("数据源3个");
  });

  it("audience line derived, checklist/cta/summary pinned exact", () => {
    const page: any = planPackagePage();
    expect(page.cards.map((c: any) => c.audience_line_zh)).toEqual([
      "适合：普通用户", "适合：个人用户", "适合：入门开发者", "适合：有用户体量的开发者和厂商",
    ]);
    const html = client.renderPackagePage(page);
    expect(html).toContain("适合：入门开发者");
    expect(html).toContain(page.summary_zh);
    const clone = () => JSON.parse(JSON.stringify(page));
    for (const mutate of [
      (p: any) => { p.cards[2].audience_line_zh = "适合：有用户体量的开发者和厂商"; },
      (p: any) => { p.cards[0].checklist[0].label_zh = "矩阵群聊"; },
      (p: any) => { p.cards[0].checklist[0].key = "matrix_group_chat"; },
      (p: any) => { p.cards[0].cta.label_zh = "立即购买"; },
      (p: any) => { p.cards[1].cta.label_zh = "当前套餐"; },
      (p: any) => { p.summary_zh = "价格已定"; },
    ]) { const bad = clone(); mutate(bad); expect(() => client.renderPackagePage(bad)).toThrow(); }
  });

  it("addons/sellable/config_version/is_current pinned exact", () => {
    const page: any = planPackagePage();
    expect(page.sellable).toBe(0);
    expect(page.addons.map((a: any) => [a.sku, a.label_zh])).toEqual([
      ["virtual_shop", "虚拟世界店铺"], ["virtual_ads", "广告位"],
    ]);
    const html = client.renderPackagePage(page);
    expect(html).toContain("虚拟世界店铺");
    expect(html).toContain("广告位");
    const clone = () => JSON.parse(JSON.stringify(page));
    for (const mutate of [
      (p: any) => { p.addons[0].label_zh = "免费赠送店铺"; },
      (p: any) => { p.addons[0].sku = "virtual_ads"; },
      (p: any) => { p.addons[0].included_in_tiers = ["advanced"]; },
      (p: any) => { p.sellable = 1; },
      (p: any) => { p.config_version = "0"; },
      (p: any) => { p.config_version = null; },
      (p: any) => { p.cards[1].is_current = "yes"; },
    ]) { const bad = clone(); mutate(bad); expect(() => client.renderPackagePage(bad)).toThrow(); }
  });
});
