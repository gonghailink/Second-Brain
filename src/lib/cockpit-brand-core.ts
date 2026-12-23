// Brand face (品牌面 2026-12-23, 掌舵人令): top-left brand
// no longer uses the open-source project icon; self-drawn
// Nexus Prime mothership mark + "Nexus Prime" wordmark beside
// it. Placements: sidebar brand, mobile topbar, auth card,
// favicon. Pure config core; static HTML renders only.
// price=null, not deployed.

export const BRAND_WORDMARK = "Nexus Prime";
export const BRAND_MARK_SRC = "/nexus-prime-mark.svg";
export const BRAND_PLACEMENTS = [
  "sidebar-brand", "topbar", "auth-card", "favicon",
] as const;
// Open-source project brand assets banned from brand spots.
export const BANNED_BRAND_ASSETS = [
  "brand-lockup.png", "brand-lockup-reverse.png",
  "brand-mark.png", "sb-mark-square.svg",
] as const;

export function planCockpitBrand(opts: {
  wordmark?: string; markSrc?: string;
  openSourceIcon?: boolean; externalAssets?: string[];
} = {}) {
  if (opts.wordmark !== undefined && opts.wordmark !== BRAND_WORDMARK)
    return { ok: false as const, reason: "wordmark_must_be_nexus_prime", price: null };
  if (opts.markSrc !== undefined && opts.markSrc !== BRAND_MARK_SRC)
    return { ok: false as const, reason: "mark_must_be_self_drawn", price: null };
  if (opts.openSourceIcon !== undefined && typeof opts.openSourceIcon !== "boolean")
    return { ok: false as const, reason: "open_source_icon_must_be_boolean", price: null };
  if (opts.openSourceIcon === true)
    return { ok: false as const, reason: "open_source_icon_banned", price: null };
  if (opts.externalAssets !== undefined &&
      (!Array.isArray(opts.externalAssets) || opts.externalAssets.length > 0))
    return { ok: false as const, reason: "external_assets_banned", price: null };
  return {
    ok: true as const,
    wordmark: BRAND_WORDMARK,
    mark_src: BRAND_MARK_SRC,
    mark_source: "self_drawn" as const,
    mark_motif: "holographic_mothership_brain_core_orbit_stars" as const,
    open_source_icon: false,
    placements: [...BRAND_PLACEMENTS],
    banned_assets: [...BANNED_BRAND_ASSETS],
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: "品牌面 · 自绘母舰图标 + Nexus Prime 字标 · 左上角/顶栏/登录/页签四处同标",
    price: null, purchasable: false,
  };
}
