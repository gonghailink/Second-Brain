import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Addon section heading/count + disabled CTA landed, but the
// count is never rendered, both addon rows render an identical
// bare 价格待定 button with no sku identity (screen reader /
// screenshot cannot tell shop from ads), and ghost keys on an
// addon (sellable/discount/...) pass validation silently.
describe("cockpit package page addon row identity", () => {
  it("renders addon count and per-addon sku identity", () => {
    const p: any = planPackagePage();
    const html = client.renderPackagePage(p);
    expect(html).toContain("附加项 · 另外收费（不含在任何档位内） · 共2项");
    expect(html).toContain('data-addon-sku="virtual_shop"');
    expect(html).toContain('data-addon-sku="virtual_ads"');
    expect(html).toContain('aria-label="虚拟世界店铺 价格待定"');
    expect(html).toContain('aria-label="广告位 价格待定"');
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("ghost keys on addon or its cta fail closed", () => {
    for (const mutate of [
      (p: any) => { p.addons[0].sellable = true; },
      (p: any) => { p.addons[1].discount = 0.5; },
      (p: any) => { p.addons[0].cta.href = "/buy"; },
      (p: any) => { delete p.addons[0].note_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
});
