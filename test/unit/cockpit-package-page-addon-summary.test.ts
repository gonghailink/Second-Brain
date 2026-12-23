import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Addon count was machine-only: heading rendered without the
// count, and addon rows carried no sku identity in the DOM
// (cards carry data-tier), so the section size and each row
// were not visible/locatable. Summary derives from the same
// addon list; invalid config exposes no summary.
describe("cockpit package page addon summary", () => {
  it("summary names addon count, rendered with sku rows", () => {
    const p: any = planPackagePage();
    expect(p.addons_summary_zh).toBe("共2项附加项 · 另外收费 · 价格待定");
    const html = client.renderPackagePage(p);
    expect(html).toContain("共2项附加项 · 另外收费 · 价格待定");
    expect(html).toContain('data-addon-sku="virtual_shop"');
    expect(html).toContain('data-addon-sku="virtual_ads"');
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("invalid config exposes no addon summary", () => {
    const p: any = planPackagePage({ config: null });
    expect(p.addons_summary_zh).toBeNull();
    expect(client.renderPackagePage(p)).not.toContain("附加项");
  });
  it("tampered summary fails closed", () => {
    for (const mutate of [
      (p: any) => { p.addons_summary_zh = "共2项附加项 · 免费开通"; },
      (p: any) => { p.addons_summary_zh = "共3项附加项 · 另外收费 · 价格待定"; },
      (p: any) => { p.addons_summary_zh = null; },
      (p: any) => { delete p.addons_summary_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
    const bad: any = JSON.parse(JSON.stringify(planPackagePage({ config: null })));
    bad.addons_summary_zh = "共2项附加项 · 另外收费 · 价格待定";
    expect(() => client.renderPackagePage(bad)).toThrow();
  });
});
