import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The per-card quota line (capacity · devices · groups ·
// data line) was the last line rebuilt in the frontend:
// nothing pinned it against the backend card, so a frontend
// drift could drop the device/group counts the admin set
// (数值全可设置, 改数值不发版) while the card still carried
// them. Backend derives quota_line_zh single source from the
// configured values; frontend pins it exact and renders it.
describe("cockpit package page quota line zh", () => {
  it("backend names the quota line per card from configured values", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.quota_line_zh)).toEqual([
      "4 MB · 0台设备 · 0个群 · 数据头条浅层 · 无数据接口",
      "300 MB · 2台设备 · 0个群 · 数据源1个",
      "1 GB · 5台设备 · 1个群 · 物联数据 · 数据源选择性单独购买",
      "10 GB · 100台设备 · 10个群 · 全部数据按类型 · 数据源选择性单独购买",
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("1 GB · 5台设备 · 1个群 · 物联数据 · 数据源选择性单独购买");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("tampered quota line fails closed, invalid config none", () => {
    const p: any = planPackagePage();
    const tampered = JSON.parse(JSON.stringify(p));
    tampered.cards[2].quota_line_zh = "1 GB · 999台设备 · 999个群 · 物联数据 · 数据源选择性单独购买";
    expect(() => client.validatePackagePage(tampered)).toThrow();
    const bad: any = planPackagePage({ config: null });
    expect(bad.cards.every((c: any) => c.quota_line_zh === null)).toBe(true);
    expect(client.renderPackagePage(bad)).toContain("数值配置无效，暂不显示数值");
    expect(client.renderPackagePage(bad)).not.toContain("台设备");
  });
});
