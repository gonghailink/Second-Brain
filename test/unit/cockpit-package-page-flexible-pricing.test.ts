import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { adminSetPrice, defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";
import { planPackagePage } from "../../src/lib/package-page-core";

// 套餐页只读 tier 配置、卡片 price:null 写死: 管理员在灵活
// 定价后台设定月价后套餐页读不到。接同一报价单源
// (quoteFlexiblePrice) 显示月价/时效价, 未设定诚实价格待定,
// 前端不自算 (只钉后端行)。price 默认 null, 未开售不变。
const AT = "2026-12-23T19:58:00+08:00";
function priced() {
  let c = defaultFlexiblePricing();
  for (const [field, v] of [["tier:entry", 1000], ["tier:medium", 2000], ["tier:advanced", 3000]] as const) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field, price_cents: v, at: AT, reason: "首定价" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return c;
}
describe("cockpit package page flexible pricing quote", () => {
  it("admin-set prices reach cards via the quote single source", () => {
    const p: any = planPackagePage({ pricing: priced() } as any);
    expect(p.cards.map((c: any) => c.monthly_price_cents)).toEqual([0, 1000, 2000, 3000]);
    const medium = p.cards[2];
    expect(medium.term_prices.map((t: any) => [t.term, t.price_cents])).toEqual([
      ["monthly", 2000], ["quarterly", null], ["semiannual", null], ["annual", 20000],
    ]);
    expect(medium.price_line_zh).toContain("月价2000美分");
    expect(medium.price_line_zh).toContain("年付20000美分");
    expect(medium.price_line_zh).toContain("三个月付价格待定");
    expect(medium.price_line_zh).toContain("未开售");
    expect(p.pricing_config_version).toBe(3);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.sellable).toBe(0);
    const html = client.renderPackagePage(p);
    expect(html).toContain("月价2000美分");
  });
  it("unset pricing stays honestly pending, corrupt pricing fails closed", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.monthly_price_cents)).toEqual([0, null, null, null]);
    expect(p.cards[1].price_line_zh).toContain("价格待定");
    expect(client.renderPackagePage(p)).toContain("价格待定");
    const bad: any = planPackagePage({ pricing: null } as any);
    expect(bad.cards.every((c: any) => c.monthly_price_cents === null && c.price_line_zh === null)).toBe(true);
    expect(bad.pricing_config_version).toBeNull();
    const tampered = JSON.parse(JSON.stringify(planPackagePage({ pricing: priced() } as any)));
    tampered.cards[2].monthly_price_cents = 1;
    expect(() => client.validatePackagePage(tampered)).toThrow();
  });
});
