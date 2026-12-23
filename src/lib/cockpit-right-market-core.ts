// Right-column market face (右栏市场商店 2026-12-23): the
// control-room right rail from the reference layout — virtual
// market zones (中央广场/科技枢纽/创作者区) over the AI virtual
// shop list. Buying is basic/free for everyone; opening a shop
// (virtual_shop) and placing ads (virtual_ads) are extra-fee
// merchant switches decided by membership entitlement (admin
// superset direct-through) via decideShopAdsAction — the face
// never invents its own gate. Own shops/ads come from the
// caller's ledger rows only; corrupt split fails closed with
// no invented shares. price=null, purchasable=false.
import { decideShopAdsAction } from "./shop-ads-switch-gate-core";

export const RIGHT_MARKET_ZONES = [
  { id: "central_plaza", label_zh: "中央广场", tint: "#22d3ee" },
  { id: "tech_hub", label_zh: "科技枢纽", tint: "#38bdf8" },
  { id: "creator_zone", label_zh: "创作者区", tint: "#f0abfc" },
] as const;

function cleanIds(rows: unknown, key: string): string[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  for (const r of rows) {
    const v = r && typeof r === "object" ? (r as Record<string, unknown>)[key] : null;
    if (typeof v === "string" && v.trim() && v.length <= 80) seen.add(v);
  }
  return [...seen];
}

export function planRightMarketFace(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  split?: unknown;
  shopRows?: unknown;
  adRows?: unknown;
} = {}) {
  const buy = decideShopAdsAction({ action: "buy", role: input.role, entitlements: input.entitlements, split: input.split });
  const shop = decideShopAdsAction({ action: "open_shop", role: input.role, entitlements: input.entitlements, split: input.split });
  const ad = decideShopAdsAction({ action: "place_ad", role: input.role, entitlements: input.entitlements, split: input.split });
  if (!shop.platform_share_pct) {
    return { ok: false as const, reason: "shop_ads_split_invalid", price: null, purchasable: false as const };
  }
  const shops = cleanIds(input.shopRows, "shop_id").map((id) => ({
    shop_id: id, feature: "virtual_shop" as const, state: "open" as const,
  }));
  const ads = cleanIds(input.adRows, "ad_id");
  return {
    ok: true as const,
    column: "right" as const,
    zones: RIGHT_MARKET_ZONES.map((z) => ({ ...z })),
    zone_count: RIGHT_MARKET_ZONES.length,
    shops, shop_count: shops.length,
    ad_count: ads.length,
    can_buy: buy.allowed,
    can_open_shop: shop.allowed,
    open_shop_reason: shop.reason,
    can_place_ad: ad.allowed,
    place_ad_reason: ad.reason,
    extra_fee: true as const,
    platform_share_pct: shop.platform_share_pct,
    merchant_share_pct: shop.merchant_share_pct,
    summary_zh: `右栏市场 · 三区 · 我的店铺 ${shops.length} · 广告 ${ads.length} · ` +
      (shop.allowed ? "店铺开关已开" : "店铺开关未开（额外付费）"),
    price: null, purchasable: false as const,
  };
}
