import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// 掌舵人 2026-12-23: 店铺/广告另外收费. Both addons carried
// the identical merchant note, so the page never said what
// each addon actually is; addon_count was derived/validated
// but never rendered. Each addon now carries its own
// description and the heading shows the count.
describe("cockpit package page addon description + count", () => {
  it("addons carry distinct descriptions, heading renders count", () => {
    const p: any = planPackagePage();
    expect(p.addons.map((a: any) => a.description_zh)).toEqual([
      "在虚拟世界开店卖商品",
      "在虚拟世界投放广告",
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("在虚拟世界开店卖商品");
    expect(html).toContain("在虚拟世界投放广告");
    expect(html).toContain("附加项 · 另外收费（不含在任何档位内） · 共2项");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("invalid config exposes no addon description/count", () => {
    const p: any = planPackagePage({ config: null });
    expect(p.addons).toEqual([]);
    const html = client.renderPackagePage(p);
    expect(html).not.toContain("在虚拟世界开店卖商品");
    expect(html).not.toContain("共2项");
  });

  it("tampered/swapped/missing description fails closed", () => {
    for (const mutate of [
      (p: any) => { p.addons[0].description_zh = "免费开店"; },
      (p: any) => {
        const d = p.addons[0].description_zh;
        p.addons[0].description_zh = p.addons[1].description_zh;
        p.addons[1].description_zh = d;
      },
      (p: any) => { delete p.addons[0].description_zh; },
      (p: any) => { p.addons[1].description_zh = null; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
});
