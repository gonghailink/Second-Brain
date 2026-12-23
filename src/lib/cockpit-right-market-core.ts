// Right-column market face (右栏市场商店 2026-12-23): the
// control-room right rail from the reference layout — virtual
// market zones (中央广场/科技枢纽/创作者区) over the AI virtual
// shop list. Buying is basic/free for everyone; opening a shop
// (virtual_shop) and placing ads (virtual_ads) are extra-fee
// merchant switches decided by membership entitlement (admin
// superset direct-through) via decideShopAdsAction — the face
// never invents its own gate. Own shops/ads come from the
// caller's ledger rows only; corrupt split fails closed with
// no invented shares. Empty rail (no shops) or a rail that
// is not connected yet shows the empty-state nebula instead
// of a black box, explicitly labelled 未接通 when the market
// backend is not wired — never a fake market. price=null,
// purchasable=false.
import { planCockpitEmptyNebula } from "./cockpit-empty-nebula-core";
import { decideShopAdsAction } from "./shop-ads-switch-gate-core";

export const RIGHT_MARKET_ZONES = [
  { id: "central_plaza", label_zh: "中央广场", label_en: "Central Plaza", tint: "#22d3ee" },
  { id: "tech_hub", label_zh: "科技枢纽", label_en: "Tech Hub", tint: "#38bdf8" },
  { id: "creator_zone", label_zh: "创作者区", label_en: "Creator Zone", tint: "#f0abfc" },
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
  connected?: unknown;
  motion?: unknown;
  reducedMotion?: unknown;
} = {}) {
  if (input.connected !== undefined && typeof input.connected !== "boolean") {
    return { ok: false as const, reason: "connected_must_be_boolean", price: null, purchasable: false as const };
  }
  const connected = input.connected ?? true;
  const buy = decideShopAdsAction({ action: "buy", role: input.role, entitlements: input.entitlements, split: input.split });
  const shop = decideShopAdsAction({ action: "open_shop", role: input.role, entitlements: input.entitlements, split: input.split });
  const ad = decideShopAdsAction({ action: "place_ad", role: input.role, entitlements: input.entitlements, split: input.split });
  if (!shop.platform_share_pct) {
    return { ok: false as const, reason: "shop_ads_split_invalid", price: null, purchasable: false as const };
  }
  // Not connected: claim no shops/ads at all — the nebula
  // fallback is labelled 未接通, ledger rows are not shown
  // as a live market.
  const shops = connected ? cleanIds(input.shopRows, "shop_id").map((id) => ({
    shop_id: id, feature: "virtual_shop" as const, state: "open" as const,
  })) : [];
  const ads = connected ? cleanIds(input.adRows, "ad_id") : [];
  const state = !connected ? "not_connected" as const
    : shops.length ? "live" as const : "empty" as const;
  const emptyState = planCockpitEmptyNebula({
    face: "right_market", count: shops.length,
    motion: input.motion as never, reducedMotion: input.reducedMotion as never,
  });
  return {
    ok: true as const,
    column: "right" as const,
    connected, state,
    empty_state: emptyState,
    zones: RIGHT_MARKET_ZONES.map((z) => ({ ...z, data_state: state,
      // Real ledger totals ride every zone row; per-zone
      // split is not recorded in shop payloads, so no
      // invented per-zone counts (四栏目真显).
      my_shop_count: shops.length, my_ad_count: ads.length })),
    zone_count: RIGHT_MARKET_ZONES.length,
    shops, shop_count: shops.length,
    ad_count: ads.length,
    can_buy: connected && buy.allowed,
    can_open_shop: shop.allowed,
    open_shop_reason: shop.reason,
    can_place_ad: ad.allowed,
    place_ad_reason: ad.reason,
    extra_fee: true as const,
    platform_share_pct: shop.platform_share_pct,
    merchant_share_pct: shop.merchant_share_pct,
    summary_zh: !connected
      ? "右栏市场未接通 · 星云兜底 · 接通后店铺会出现在这里"
      : `右栏市场 · 三区 · 我的店铺 ${shops.length} · 广告 ${ads.length} · ` +
        (shop.allowed ? "店铺开关已开" : "店铺开关未开（额外付费）"),
    price: null, purchasable: false as const,
  };
}
