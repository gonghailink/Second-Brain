import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// 掌舵人 2026-12-23: 开通虚拟世界店铺和广告位另外收费;
// 普通用户可以购买商品, 但不能打广告和开店. Package page
// addons must say so: merchant switches opened independently,
// extra charge, price pending — not just a bare label.
describe("cockpit package page addon merchant note", () => {
  it("addons carry merchant switch kind + note, rendered", () => {
    const p: any = planPackagePage();
    expect(p.addons.map((a: any) => a.switch_kind)).toEqual([
      "merchant_paid",
      "merchant_paid",
    ]);
    expect(p.addons[0].note_zh).toContain("开店卖商品");
    expect(p.addons[1].note_zh).toContain("投放广告");
    for (const a of p.addons) {
      expect(a.note_zh).toContain("商家开关单独开通 · 另外收费 · 价格待定");
      expect(a.eligibility_zh).toContain("普通用户可买商品");
      expect(a.extra_charge).toBe(true);
      expect(a.price).toBeNull();
      expect(a.purchasable).toBe(false);
    }
    const html = client.renderPackagePage(p);
    expect(html).toContain("虚拟世界店铺");
    expect(html).toContain("广告位");
    expect(html).toContain("商家开关单独开通");
    expect(html).toContain("普通用户可买商品，开店须单独开通商家开关");
    expect(html).toContain("普通用户可买商品，打广告须单独开通商家开关");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("tampered addon note/kind fails closed", () => {
    for (const mutate of [
      (p: any) => { p.addons[0].note_zh = "免费赠送"; },
      (p: any) => { p.addons[1].note_zh = "另外收费"; },
      (p: any) => { p.addons[0].switch_kind = "basic_free"; },
      (p: any) => { delete p.addons[0].note_zh; },
      (p: any) => { delete p.addons[1].switch_kind; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
});
