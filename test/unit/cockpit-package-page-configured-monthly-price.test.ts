import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

// Admin-set monthly numerics never reached the package cards:
// plan tiers carry price_cents, but the card dropped it, so
// after the admin sets a monthly price the card still read
// only candidate anchor + 价格待定, drifting from the
// tier-config face (月价已设定N/3档). Expose the configured
// monthly cents + Chinese line single source per card, and
// let anchor suffix / CTA say 尚未开售 once set — still
// price=null, purchasable=false, sellable=0 until opening.
const set = (config: any, field: string, value: any, at: string) => {
  const r: any = adminSetTierValue(config, {
    actor_is_admin: true, actor: "owner", field, value, at,
    reason: "数值可设置",
  });
  expect(r.ok).toBe(true);
  return r.config;
};

describe("cockpit package page configured monthly price", () => {
  it("default: free fixed zero, paid honestly pending", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.configured_monthly_cents))
      .toEqual([0, null, null, null]);
    expect(p.cards.map((c: any) => c.configured_monthly_price_zh)).toEqual([
      "月价固定为零",
      "月价待设定",
      "月价待设定",
      "月价待设定",
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("月价待设定");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("admin-set monthly price shows on card, anchor and CTA follow", () => {
    let c = set(defaultTierConfig(), "entry:monthly_cents", 1200,
      "2026-12-23T19:00:00+08:00");
    c = set(c, "advanced:monthly_cents", 5500,
      "2026-12-23T19:00:30+08:00");
    const p: any = planPackagePage({ config: c });
    const entry = p.cards[1];
    const medium = p.cards[2];
    const advanced = p.cards[3];
    expect(entry.configured_monthly_cents).toBe(1200);
    expect(entry.configured_monthly_price_zh)
      .toBe("月价已设定1200美分/月（尚未开售）");
    expect(entry.anchor_line_zh).toContain("尚未开售");
    expect(entry.anchor_line_zh).not.toContain("价格待定");
    expect(entry.cta.label_zh).toBe("尚未开售");
    expect(advanced.configured_monthly_cents).toBe(5500);
    expect(advanced.cta.label_zh).toBe("尚未开售");
    expect(medium.configured_monthly_cents).toBeNull();
    expect(medium.configured_monthly_price_zh).toBe("月价待设定");
    expect(medium.cta.label_zh).toBe("价格待定");
    expect(entry.price).toBeNull();
    expect(entry.purchasable).toBe(false);
    const html = client.renderPackagePage(p);
    expect(html).toContain("月价已设定1200美分/月（尚未开售）");
    expect(html).toContain("月价已设定5500美分/月（尚未开售）");
    // Cleared back to pending: card follows config again.
    c = set(c, "entry:monthly_cents", null, "2026-12-23T19:01:00+08:00");
    const q: any = planPackagePage({ config: c });
    expect(q.cards[1].configured_monthly_cents).toBeNull();
    expect(q.cards[1].configured_monthly_price_zh).toBe("月价待设定");
    expect(q.cards[1].cta.label_zh).toBe("价格待定");
    expect(client.validatePackagePage(q)).toBe(q);
  });

  it("invalid config exposes none; tamper fails closed", () => {
    const bad: any = planPackagePage({ config: null });
    for (const card of bad.cards) {
      expect(card.configured_monthly_cents).toBeNull();
      expect(card.configured_monthly_price_zh).toBeNull();
    }
    expect(client.renderPackagePage(bad)).not.toContain("月价已设定");
    let c = set(defaultTierConfig(), "entry:monthly_cents", 1200,
      "2026-12-23T19:00:00+08:00");
    const p: any = planPackagePage({ config: c });
    for (const mutate of [
      (x: any) => { x.cards[1].configured_monthly_cents = 999; },
      (x: any) => { x.cards[1].configured_monthly_cents = null; },
      (x: any) => {
        x.cards[1].configured_monthly_price_zh = "月价已设定999美分/月（尚未开售）";
      },
      (x: any) => { x.cards[1].cta.label_zh = "价格待定"; },
      (x: any) => {
        x.cards[1].anchor_line_zh =
          "参考锚 $9–$15/月 · 年付付10用12 · 价格待定";
      },
      (x: any) => { x.cards[2].configured_monthly_cents = 2500; },
      (x: any) => { delete x.cards[1].configured_monthly_price_zh; },
    ]) {
      const x: any = JSON.parse(JSON.stringify(p));
      mutate(x);
      expect(() => client.validatePackagePage(x)).toThrow();
    }
  });
});
