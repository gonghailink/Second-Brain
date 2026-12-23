import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-right-market.js";
import { planRightMarketFace } from "../../src/lib/cockpit-right-market-core";

describe("cockpit right-column market face", () => {
  it("three zones, buy free, shop/ads gated by merchant switches", () => {
    const off: any = planRightMarketFace({ role: "member", entitlements: {} });
    expect(off.ok).toBe(true); expect(off.price).toBeNull(); expect(off.purchasable).toBe(false);
    expect(off.column).toBe("right");
    expect(off.zones.map((z: any) => z.label_zh)).toEqual(["中央广场", "科技枢纽", "创作者区"]);
    expect(off.can_buy).toBe(true);
    expect(off.can_open_shop).toBe(false); expect(off.open_shop_reason).toBe("merchant_switch_off");
    expect(off.can_place_ad).toBe(false);
    expect(off.platform_share_pct).toEqual({ low: 60, high: 70 });
    expect(off.merchant_share_pct).toEqual({ low: 30, high: 40 });
    const on: any = planRightMarketFace({
      role: "member", entitlements: { virtual_shop: true, virtual_ads: "yes" },
      shopRows: [{ shop_id: "s1" }, { shop_id: "s1" }, { shop_id: "" }, { bad: 1 }],
      adRows: [{ ad_id: "a1" }],
    });
    expect(on.can_open_shop).toBe(true);
    expect(on.can_place_ad).toBe(false); // non-boolean grant fails closed
    expect(on.shop_count).toBe(1); expect(on.shops[0].shop_id).toBe("s1");
    expect(on.ad_count).toBe(1);
    const admin: any = planRightMarketFace({ role: "admin", entitlements: {} });
    expect(admin.can_open_shop).toBe(true); expect(admin.can_place_ad).toBe(true);
  });
  it("corrupt split fails closed; client rejects tampered payloads", () => {
    expect(planRightMarketFace({ split: { low: 10, high: 90 } }).ok).toBe(false);
    const r: any = planRightMarketFace({ role: "member", entitlements: { virtual_shop: true } });
    expect(client.validRightMarket(r)).toBe(true);
    expect(client.validRightMarket({ ...r, shop_count: 9 })).toBe(false);
    expect(client.validRightMarket({ ...r, price: 9 })).toBe(false);
    expect(client.validRightMarket({ ...r, platform_share_pct: { low: 10, high: 90 } })).toBe(false);
    expect(client.validRightMarket(null)).toBe(false);
  });
  it("empty rail shows nebula fallback, not a black box", () => {
    const r: any = planRightMarketFace({ role: "member", entitlements: {} });
    expect(r.connected).toBe(true); expect(r.state).toBe("empty");
    expect(r.empty_state.face).toBe("right_market");
    expect(r.empty_state.show_empty).toBe(true);
    expect(r.empty_state.star_count).toBeGreaterThan(0);
    expect(client.validRightMarket(r)).toBe(true);
    const el: any = { innerHTML: "" };
    client.render(el, r);
    expect(el.innerHTML).toContain("cockpit-right-market-nebula");
    expect(el.innerHTML).toContain("暂无店铺");
    expect(el.innerHTML).toContain(r.empty_state.guide_zh);
    const live: any = planRightMarketFace({
      role: "member", entitlements: { virtual_shop: true },
      shopRows: [{ shop_id: "s1" }],
    });
    expect(live.state).toBe("live");
    expect(live.empty_state.show_empty).toBe(false);
    expect(client.validRightMarket(live)).toBe(true);
    const el2: any = { innerHTML: "" };
    client.render(el2, live);
    expect(el2.innerHTML).toContain("s1 · 营业中");
    expect(el2.innerHTML).not.toContain("cockpit-right-market-nebula");
  });
  it("not connected labelled 未接通, claims no shops, tamper rejected", () => {
    const r: any = planRightMarketFace({
      role: "admin", entitlements: {}, connected: false,
      shopRows: [{ shop_id: "ghost" }], adRows: [{ ad_id: "a1" }],
    });
    expect(r.state).toBe("not_connected"); expect(r.connected).toBe(false);
    expect(r.shop_count).toBe(0); expect(r.ad_count).toBe(0);
    expect(r.can_buy).toBe(false);
    expect(r.summary_zh).toContain("未接通");
    expect(r.empty_state.show_empty).toBe(true);
    expect(client.validRightMarket(r)).toBe(true);
    const el: any = { innerHTML: "" };
    client.render(el, r);
    expect(el.innerHTML).toContain("未接通");
    expect(el.innerHTML).not.toContain("ghost");
    expect((planRightMarketFace({ connected: "yes" as never }) as any).reason)
      .toBe("connected_must_be_boolean");
    expect(client.validRightMarket({ ...r, state: "live" })).toBe(false);
    expect(client.validRightMarket({ ...r, connected: true })).toBe(false);
    const el3: any = { innerHTML: "" };
    client.renderNotConnected(el3);
    expect(el3.innerHTML).toContain("未接通");
    expect(el3.innerHTML).toContain("cockpit-right-market-nebula");
    expect(el3.innerHTML).not.toContain("营业中");
  });
  it("zones carry English labels + real ledger totals, no invented split", () => {
    const r: any = planRightMarketFace({
      role: "admin", entitlements: {},
      shopRows: [{ shop_id: "s1" }, { shop_id: "s2" }],
      adRows: [{ ad_id: "a1" }],
    });
    expect(r.zones.map((z: any) => z.label_en))
      .toEqual(["Central Plaza", "Tech Hub", "Creator Zone"]);
    for (const z of r.zones) {
      expect(z.data_state).toBe("live");
      expect(z.my_shop_count).toBe(2);
      expect(z.my_ad_count).toBe(1);
    }
  });
});
