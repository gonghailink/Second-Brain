import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// 四档时效定版 (月付/三个月付/半年付/年付, 周期越长越划算,
// 年付付10用12先收未来钱) but the package page only exposed
// the annual pair — quarterly/semiannual never reached the
// page, so users could not see the four terms at all. Terms
// come from the pricing table single source; quarterly and
// semiannual discounts stay honestly pending (months_paid
// null, never invented), price=null throughout.
describe("cockpit package page billing terms", () => {
  it("four terms exposed exact and rendered", () => {
    const p: any = planPackagePage();
    expect(p.billing_terms).toEqual([
      { term: "monthly", label_zh: "月付", months_paid: 1, months_granted: 1, discount_pending_pricing: false, prepaid_future_money: false, price: null, purchasable: false },
      { term: "quarterly", label_zh: "三个月付", months_paid: null, months_granted: 3, discount_pending_pricing: true, prepaid_future_money: true, price: null, purchasable: false },
      { term: "semiannual", label_zh: "半年付", months_paid: null, months_granted: 6, discount_pending_pricing: true, prepaid_future_money: true, price: null, purchasable: false },
      { term: "annual", label_zh: "年付", months_paid: 10, months_granted: 12, discount_pending_pricing: false, prepaid_future_money: true, price: null, purchasable: false },
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("月付付1用1个月");
    expect(html).toContain("三个月付用3个月折扣待定");
    expect(html).toContain("半年付用6个月折扣待定");
    expect(html).toContain("年付付10用12个月");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("tampered term fails closed, invalid config exposes none", () => {
    const p: any = planPackagePage();
    const tampered = JSON.parse(JSON.stringify(p));
    tampered.billing_terms[1].months_paid = 2;
    expect(() => client.validatePackagePage(tampered)).toThrow();
    const ghost = JSON.parse(JSON.stringify(p));
    ghost.billing_terms[3].discount = 0.5;
    expect(() => client.validatePackagePage(ghost)).toThrow();
    const bad: any = planPackagePage({ config: null });
    expect(bad.config_valid).toBe(false);
    expect(bad.billing_terms).toEqual([]);
    expect(client.renderPackagePage(bad)).not.toContain("三个月付");
  });
});
