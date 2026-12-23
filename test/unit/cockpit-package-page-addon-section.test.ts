import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// 掌舵人 2026-12-23: 店铺/广告另外收费, 不含在档位内.
// Addon rows rendered bare under the cards with no section
// heading/count and no disabled CTA (cards have one) — a
// user cannot tell these are a separate extra-charge section
// that is not yet purchasable.
describe("cockpit package page addon section", () => {
  it("addons carry section heading/count + disabled CTA, rendered", () => {
    const p: any = planPackagePage();
    expect(p.addon_count).toBe(2);
    expect(p.addon_count).toBe(p.addons.length);
    expect(p.addons_heading_zh).toBe("附加项 · 另外收费（不含在任何档位内）");
    for (const a of p.addons) {
      expect(a.cta).toEqual({ label_zh: "价格待定", disabled: true });
      expect(a.price).toBeNull();
      expect(a.purchasable).toBe(false);
    }
    const html = client.renderPackagePage(p);
    expect(html).toContain("附加项 · 另外收费（不含在任何档位内）");
    // Three non-current card buttons bare; two addon buttons
    // carry per-addon aria-labels (row-identity line).
    expect(html.match(/<button disabled>价格待定<\/button>/g)).toBeNull(); // card CTAs carry tier aria-labels
    expect(html.match(/<button disabled aria-label="[^"]+ 价格待定"( data-order-sku="tier:(entry|medium|advanced)")?>价格待定<\/button>/g)).toHaveLength(5); // 3 paid cards (order entry wired) + 2 addons
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("invalid config exposes no addon section", () => {
    const p: any = planPackagePage({ config: null });
    expect(p.config_valid).toBe(false);
    expect(p.addons).toEqual([]);
    expect(p.addon_count).toBe(0);
    expect(p.addons_heading_zh).toBeNull();
    const html = client.renderPackagePage(p);
    expect(html).not.toContain("附加项");
    expect(html).not.toContain("虚拟世界店铺");
  });

  it("tampered heading/count/cta fails closed", () => {
    for (const mutate of [
      (p: any) => { p.addons_heading_zh = "免费附加项"; },
      (p: any) => { p.addons_heading_zh = null; },
      (p: any) => { delete p.addons_heading_zh; },
      (p: any) => { p.addon_count = 0; },
      (p: any) => { p.addon_count = 3; },
      (p: any) => { delete p.addon_count; },
      (p: any) => { p.addons[0].cta.label_zh = "立即开通"; },
      (p: any) => { p.addons[1].cta.disabled = false; },
      (p: any) => { delete p.addons[0].cta; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
    const bad: any = JSON.parse(JSON.stringify(planPackagePage({ config: null })));
    bad.addons_heading_zh = "附加项 · 另外收费（不含在任何档位内）";
    bad.addon_count = 2;
    expect(() => client.renderPackagePage(bad)).toThrow();
  });
});
