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
});
