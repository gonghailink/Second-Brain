import { describe, expect, it } from "vitest";
import { planVirtualShopAds } from "../../src/lib/virtual-shop-ads-core";
import { buildCockpitBackendsBatch10, MEMBERSHIP_ADVANCED_FEATURES } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-virtual-shop-ads.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("virtual-world shop/ads paid switches (price=null)", () => {
  it("ordinary user can buy goods but cannot open shop or advertise", () => {
    const r = planVirtualShopAds({ role: "member", entitlements: {} }) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.buy.allowed).toBe(true);
    expect(r.buy.tier).toBe("basic_free");
    for (const k of ["shop", "ads"]) {
      expect(r[k].allowed).toBe(false);
      expect(r[k].reason).toBe("merchant_switch_off");
      expect(r[k].extra_fee).toBe(true); // 另外收费, separate from membership
      expect(r[k].price).toBeNull();
      expect(r[k].purchasable).toBe(false);
    }
    expect(r.shop.feature).toBe("virtual_shop");
    expect(r.ads.feature).toBe("virtual_ads");
  });

  it("merchant entitlement opens each switch independently; garbage fails closed", () => {
    const r = planVirtualShopAds({ role: "member", entitlements: { virtual_shop: true } }) as any;
    expect(r.shop.allowed).toBe(true);
    expect(r.ads.allowed).toBe(false);
    const g = planVirtualShopAds({ role: "member", entitlements: { virtual_shop: "yes", virtual_ads: 1 } as never }) as any;
    expect(g.shop.allowed).toBe(false);
    expect(g.ads.allowed).toBe(false);
    const a = planVirtualShopAds({ role: "admin", entitlements: {} }) as any;
    expect(a.shop.allowed).toBe(true);
    expect(a.ads.allowed).toBe(true);
    expect(a.buy.allowed).toBe(true);
  });

  it("backend face whitelisted, switches registered advanced, member default off", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("virtual_shop_ads");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("virtual_shop");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("virtual_ads");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.virtual_shop_ads({ session: member })) as any;
    expect(r.buy.allowed).toBe(true);
    expect(r.shop.allowed).toBe(false);
    expect(r.ads.allowed).toBe(false);
    expect(r.price).toBeNull();
    const ra = (await b.virtual_shop_ads({ session: admin })) as any;
    expect(ra.shop.allowed).toBe(true);
    expect(ra.ads.allowed).toBe(true);
  });

  it("frontend validates fail-closed and renders 购买/开店/广告位", () => {
    const r = planVirtualShopAds({ role: "member", entitlements: {} }) as any;
    const html = client.renderVirtualShopAds(r);
    expect(html).toContain("购买商品");
    expect(html).toContain("开店");
    expect(html).toContain("广告位");
    expect(html).toContain("另外收费");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, buy: { ...r.buy, allowed: false } },
      { ...r, shop: { ...r.shop, extra_fee: false } },
      { ...r, ads: { ...r.ads, price: 5 } },
      null,
    ]) expect(() => client.validateVirtualShopAds(bad)).toThrow("bad_virtual_shop_ads_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-virtual-shop-ads"');
    expect(page).toContain('<script src="js/membership-virtual-shop-ads.js" defer></script>');
  });
});
