import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Free tier monthly price is fixed zero (not pending), but a
// non-current free card carried the paid cards' 价格待定 CTA
// and rendered "免费 · 价格待定" — self-contradictory. Free
// card says 免费档, paid cards keep 价格待定, price=null.
describe("cockpit package page free card cta", () => {
  it("non-current free card is 免费档, paid stay 价格待定", () => {
    const p: any = planPackagePage({ admin: true });
    expect(p.current_tier).toBe("advanced");
    expect(p.cards[0].cta).toEqual({ label_zh: "免费档", disabled: true });
    expect(p.cards[1].cta.label_zh).toBe("价格待定");
    expect(p.cards[3].cta.label_zh).toBe("当前套餐");
    const html = client.renderPackagePage(p);
    expect(html).toContain("<div>免费</div>");
    expect(html).not.toContain("免费 · 价格待定");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("current free card stays 当前套餐, no 免费·价格待定 line", () => {
    const p: any = planPackagePage();
    expect(p.cards[0].cta.label_zh).toBe("当前套餐");
    const html = client.renderPackagePage(p);
    expect(html).toContain("<div>免费</div>");
    expect(html).not.toContain("免费 · 价格待定");
  });
  it("tampered free/paid cta labels fail closed", () => {
    for (const mutate of [
      (p: any) => { p.cards[0].cta.label_zh = "价格待定"; },
      (p: any) => { p.cards[0].cta.label_zh = "立即开通"; },
      (p: any) => { p.cards[1].cta.label_zh = "免费档"; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage({ admin: true })));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
});
