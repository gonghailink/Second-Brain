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
// sellable=0, purchasable=false, not deployed.
import { planCockpitEmptyNebula } from "./cockpit-empty-nebula-core";
import { decideShopAdsAction } from "./shop-ads-switch-gate-core";

export const RIGHT_MARKET_ZONES = [
  { id: "central_plaza", label_zh: "中央广场", label_en: "Central Plaza", tint: "#22d3ee" },
  { id: "tech_hub", label_zh: "科技枢纽", label_en: "Tech Hub", tint: "#38bdf8" },
  { id: "creator_zone", label_zh: "创作者区", label_en: "Creator Zone", tint: "#f0abfc" },
] as const;

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (an inherited role:"admin"
// or shopRows must not impersonate a declaration), accessors
// never invoked, ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });

function cleanId(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim() || v.length > 80) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v;
}

function cleanIds(rows: unknown, key: string): string[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  // Bounded scan: ledger rows beyond the cap are not read, and
  // only an own enumerable data field counts — an inherited or
  // accessor shop_id/ad_id never impersonates a ledger row.
  for (const r of rows.slice(0, 1024)) {
    if (!r || typeof r !== "object" || Array.isArray(r)) continue;
    const d = Object.getOwnPropertyDescriptor(r, key);
    if (!d || !d.enumerable || !("value" in d)) continue;
    const id = cleanId(d.value);
    if (id !== null) seen.add(id);
    if (seen.size >= 512) break;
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
  const snap = ownSnapshot(input, new Set([
    "role", "entitlements", "split", "shopRows", "adRows",
    "connected", "motion", "reducedMotion",
  ]));
  if (!snap.ok) return deny("invalid_right_market_input");
  const f = snap.fields;
  const connectedIn = f.get("connected");
  if (connectedIn !== undefined && typeof connectedIn !== "boolean") {
    return deny("connected_must_be_boolean");
  }
  const connected = connectedIn ?? true;
  const role = f.get("role");
  const entitlements = f.get("entitlements") as Record<string, unknown> | null;
  const split = f.get("split");
  const buy = decideShopAdsAction({ action: "buy", role, entitlements, split });
  const shop = decideShopAdsAction({ action: "open_shop", role, entitlements, split });
  const ad = decideShopAdsAction({ action: "place_ad", role, entitlements, split });
  if (!shop.platform_share_pct) {
    return deny("shop_ads_split_invalid");
  }
  // Not connected: claim no shops/ads at all — the nebula
  // fallback is labelled 未接通, ledger rows are not shown
  // as a live market.
  const shops = connected ? cleanIds(f.get("shopRows"), "shop_id").map((id) => ({
    shop_id: id, feature: "virtual_shop" as const, state: "open" as const,
  })) : [];
  const ads = connected ? cleanIds(f.get("adRows"), "ad_id") : [];
  const state = !connected ? "not_connected" as const
    : shops.length ? "live" as const : "empty" as const;
  const emptyState = planCockpitEmptyNebula({
    face: "right_market", count: shops.length,
    motion: f.get("motion") as never, reducedMotion: f.get("reducedMotion") as never,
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
    price: null, sellable: 0 as const, purchasable: false as const,
  };
}
