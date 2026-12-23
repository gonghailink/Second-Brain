import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { adminSetPrice, defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";
import { planPackagePage } from "../../src/lib/package-page-core";

// 数据包单独购买入口: 定价配置有 data_pack_monthly_cents、
// 报价有档位资格闸, 但套餐页无数据包清单、place_order 不认
// pack SKU — 中/高级选择性单买、入门选1数据源无入口。
const AT = "2026-12-23T20:07:00+08:00";
function withPacks() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["pack:energy", 500], ["pack:trade", 600], ["pack:trade", null]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: AT, reason: "数据包定价" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}
describe("cockpit package page data pack single-buy entry", () => {
  it("pack list derives from pricing config with order sku and honest price", () => {
    const p: any = planPackagePage({ pricing: withPacks(), iot_connect: true } as any);
    expect(p.data_pack_count).toBe(2);
    expect(p.data_packs.map((x: any) => [x.pack, x.order_sku, x.monthly_cents])).toEqual([
      ["energy", "pack:energy", 500], ["trade", "pack:trade", null],
    ]);
    expect(p.data_packs[0].price_zh).toContain("500美分/月");
    expect(p.data_packs[1].price_zh).toContain("价格待定");
    expect(p.data_packs[0].eligibility_zh).toContain("入门选1个数据源");
    expect(p.data_packs[0].eligibility_zh).toContain("中级/高级选择性单独购买");
    expect(p.data_packs[0].eligible_for_current).toBe(true);
    expect(p.data_packs.every((x: any) => x.price === null && x.purchasable === false)).toBe(true);
    const html = client.renderPackagePage(p);
    expect(html).toContain("energy");
    expect(html).toContain('data-order-sku="pack:energy"');
  });
  it("free tier not eligible, no packs honest empty, corrupt pricing no list", () => {
    const free: any = planPackagePage({ pricing: withPacks() } as any);
    expect(free.data_packs[0].eligible_for_current).toBe(false);
    const none: any = planPackagePage();
    expect(none.data_pack_count).toBe(0);
    expect(none.data_packs).toEqual([]);
    expect(client.renderPackagePage(none)).toContain("暂无数据包");
    const bad: any = planPackagePage({ pricing: null } as any);
    expect(bad.data_packs).toEqual([]);
    expect(bad.data_packs_heading_zh).toBeNull();
    const tampered = JSON.parse(JSON.stringify(planPackagePage({ pricing: withPacks() } as any)));
    tampered.data_packs[0].monthly_cents = 1;
    expect(() => client.validatePackagePage(tampered)).toThrow();
  });
});
