import { describe, expect, it } from "vitest";
import { decideShopAdsAction, validateShopAdsSplit } from "../../src/lib/shop-ads-switch-gate-core";

describe("shop/ads gate own face", () => {
  it("inherited grant/role/action/split do not impersonate", () => {
    const ent = Object.create({ virtual_shop: true });
    expect(decideShopAdsAction({ action: "open_shop", entitlements: ent }))
      .toMatchObject({ allowed: false, reason: "merchant_switch_off", price: null, purchasable: false });
    const input = Object.create({ action: "open_shop", role: "admin" });
    expect(decideShopAdsAction(input)).toMatchObject({ allowed: false, reason: "invalid_shop_ads_action" });
    expect(validateShopAdsSplit(Object.create({ low: 60, high: 70 }))).toBeNull();
    const arr: any = []; arr.virtual_shop = true;
    expect(decideShopAdsAction({ action: "open_shop", entitlements: arr }).allowed).toBe(false);
  });
  it("throwing getters fail closed, never crash; flipping grant read once", () => {
    const ent: any = {};
    Object.defineProperty(ent, "virtual_shop", { enumerable: true, get() { throw new Error("boom"); } });
    expect(decideShopAdsAction({ action: "open_shop", entitlements: ent }))
      .toMatchObject({ allowed: false, reason: "merchant_switch_off" });
    const split: any = { high: 70 };
    Object.defineProperty(split, "low", { enumerable: true, get() { throw new Error("boom"); } });
    expect(validateShopAdsSplit(split)).toBeNull();
    let reads = 0;
    const flip: any = {};
    Object.defineProperty(flip, "virtual_ads", { enumerable: true, get() { reads++; return reads === 1; } });
    expect(decideShopAdsAction({ action: "place_ad", entitlements: flip }).allowed).toBe(true);
    expect(reads).toBe(1);
  });
  it("producer shapes unchanged: own grant, admin, explicit undefined split defaults", () => {
    expect(decideShopAdsAction({ action: "open_shop", entitlements: { virtual_shop: true }, split: undefined }))
      .toMatchObject({ allowed: true, platform_share_pct: { low: 60, high: 70 }, price: null });
    expect(decideShopAdsAction({ action: "place_ad", role: "admin", entitlements: {} }).allowed).toBe(true);
    expect(validateShopAdsSplit({ low: 62, high: 68 })).toEqual({ low: 62, high: 68 });
  });
});
