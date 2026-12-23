import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Shop and ads addons carried the identical note, so the page
// never said what each one actually does. Each addon now has
// its own note + eligibility line, pinned exact in the client.
describe("cockpit package page addon distinct notes", () => {
  it("shop/ads notes and eligibility differ and render", () => {
    const p: any = planPackagePage();
    expect(p.addons[0].note_zh).toBe(
      "开店卖商品 · 商家开关单独开通 · 另外收费 · 价格待定",
    );
    expect(p.addons[1].note_zh).toBe(
      "投放广告 · 商家开关单独开通 · 另外收费 · 价格待定",
    );
    expect(p.addons[0].eligibility_zh).toBe(
      "普通用户可买商品，开店须单独开通商家开关",
    );
    expect(p.addons[1].eligibility_zh).toBe(
      "普通用户可买商品，打广告须单独开通商家开关",
    );
    const html = client.renderPackagePage(p);
    expect(html).toContain("开店卖商品");
    expect(html).toContain("投放广告");
    expect(html).toContain("开店须单独开通商家开关");
    expect(html).toContain("打广告须单独开通商家开关");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("swapped/tampered addon note or eligibility fails closed", () => {
    for (const mutate of [
      (p: any) => { p.addons[0].note_zh = p.addons[1].note_zh; },
      (p: any) => { p.addons[1].eligibility_zh = p.addons[0].eligibility_zh; },
      (p: any) => { p.addons[0].eligibility_zh = "人人可开店"; },
      (p: any) => { delete p.addons[1].eligibility_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });

  it("invalid config exposes no addon notes", () => {
    const p: any = planPackagePage({ config: null });
    expect(p.addons).toEqual([]);
    expect(p.addon_count).toBe(0);
    expect(client.renderPackagePage(p)).not.toContain("开店卖商品");
  });
});
