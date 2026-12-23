import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The per-card data line was rebuilt in the frontend, and the
// advanced finite-quota branch dropped 选择性单独购买 while
// the medium finite branch kept it — advanced data read as
// bundled, against the 定版 selective single-buy. Backend
// derives data_line_zh (single source, quota follows admin
// config); frontend pins it exact and renders it.
describe("cockpit package page data line zh", () => {
  it("backend names the data line per card, advanced keeps selective single-buy", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.data_line_zh)).toEqual([
      "数据头条浅层 · 无数据接口",
      "数据源1个",
      "物联数据 · 数据源选择性单独购买",
      "全部数据按类型 · 数据源选择性单独购买",
    ]);
    const finite = JSON.parse(JSON.stringify(p));
    finite.cards[2].data_source_quota = 5;
    finite.cards[2].data_line_zh = "物联数据 · 数据源5个 · 选择性单独购买";
    finite.cards[3].data_source_quota = 9;
    finite.cards[3].data_line_zh = "全部数据 · 数据源9个 · 选择性单独购买";
    finite.cards[2].quota_line_zh = "1 GB · 5台设备 · 1个群 · 物联数据 · 数据源5个 · 选择性单独购买";
    finite.cards[3].quota_line_zh = "10 GB · 100台设备 · 10个群 · 全部数据 · 数据源9个 · 选择性单独购买";
    finite.cards[2].vs_current_line_zh = "比当前多：容量+1020 MB · 设备+5台 · 群+1个 · 数据源+5个 · 新增功能：万物互联、群聊";
    finite.cards[3].vs_current_line_zh = "比当前多：容量+10236 MB · 设备+100台 · 群+10个 · 数据源+9个 · 新增功能：万物互联、群聊、矩阵群聊、数据接口";
    const html = client.renderPackagePage(finite);
    expect(html).toContain("全部数据 · 数据源9个 · 选择性单独购买");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("tampered data line fails closed, invalid config none", () => {
    const p: any = planPackagePage();
    const tampered = JSON.parse(JSON.stringify(p));
    tampered.cards[3].data_line_zh = "全部数据免费全开";
    expect(() => client.validatePackagePage(tampered)).toThrow();
    const bad: any = planPackagePage({ config: null });
    expect(bad.cards.every((c: any) => c.data_line_zh === null)).toBe(true);
    expect(client.renderPackagePage(bad)).not.toContain("选择性单独购买");
  });
});
