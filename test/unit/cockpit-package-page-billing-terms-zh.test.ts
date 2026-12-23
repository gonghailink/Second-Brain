import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Billing terms reached the page, but the rendered line
// dropped months_granted for the discount-pending terms:
// "三个月付折扣待定" never says it grants 3 months, same for
// semiannual 6 — the 时效 duration is invisible exactly where
// the discount is pending. Backend derives one Chinese line
// (single source); frontend pins it exact and renders it.
describe("cockpit package page billing terms zh", () => {
  it("terms line names granted months for every term", () => {
    const p: any = planPackagePage();
    expect(p.billing_terms_zh).toBe(
      "月付付1用1个月 · 三个月付用3个月折扣待定 · 半年付用6个月折扣待定 · 年付付10用12个月 · 价格待定",
    );
    const html = client.renderPackagePage(p);
    expect(html).toContain("三个月付用3个月折扣待定");
    expect(html).toContain("半年付用6个月折扣待定");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("tampered terms line fails closed, invalid config none", () => {
    const p: any = planPackagePage();
    const tampered = JSON.parse(JSON.stringify(p));
    tampered.billing_terms_zh = "三个月付用12个月折扣待定";
    expect(() => client.validatePackagePage(tampered)).toThrow();
    const bad: any = planPackagePage({ config: null });
    expect(bad.billing_terms_zh).toBeNull();
    expect(client.renderPackagePage(bad)).not.toContain("用3个月");
  });
});
