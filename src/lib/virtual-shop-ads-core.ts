// Virtual-world shop/ads paid switches (掌舵人 2026-12-23:
// 开通虚拟世界店铺和广告位另外收费; 普通用户可以购买商品,
// 但不能打广告和开店 — 这是基础功能分工).
// Buying goods is basic/free for every ordinary user. Opening a
// shop (virtual_shop) and advertising (virtual_ads) are merchant
// switches charged EXTRA on top of membership (extra_fee), each
// opened independently by its own entitlement; admin direct-
// through (superset). Mechanism only: price stays null, nothing
// purchasable until 掌舵人 opens payment. Non-boolean entitlement
// values fail closed (never truthy-coerced open).
export const VIRTUAL_SHOP_FEATURE = "virtual_shop";
export const VIRTUAL_ADS_FEATURE = "virtual_ads";

export function planVirtualShopAds(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
}) {
  const isAdmin = input?.role === "admin";
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const merchant = (feature: string, label_zh: string) => {
    const allowed = isAdmin || ent[feature] === true;
    return {
      feature,
      label_zh,
      allowed,
      tier: isAdmin ? "admin_superset" : "merchant_paid",
      ...(allowed ? {} : { reason: "merchant_switch_off" }),
      extra_fee: true,
      price: null,
      purchasable: false,
    };
  };
  return {
    ok: true as const,
    state: "price_pending" as const,
    buy: {
      feature: "virtual_buy",
      label_zh: "购买商品",
      allowed: true,
      tier: "basic_free",
      extra_fee: false,
      price: null,
      purchasable: false,
    },
    shop: merchant(VIRTUAL_SHOP_FEATURE, "虚拟世界店铺"),
    ads: merchant(VIRTUAL_ADS_FEATURE, "广告位"),
    price: null,
    purchasable: false,
  };
}
