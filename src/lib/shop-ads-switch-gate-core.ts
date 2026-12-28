// Shop/ads extra-fee switch enforcement (掌舵人 2026-12-23:
// 店铺广告另外收费, 基础免费不含, 开通才可用; 平台分成
// 60-70% 数值可设置). planVirtualShopAds only displayed the
// switches — no open-shop / place-ad action enforced them, and
// the 60-70 split was hardcoded copy. This core is the
// enforcement decision: buying stays basic/free for everyone;
// opening a shop (virtual_shop) and placing ads (virtual_ads)
// each need their own extra-fee entitlement (admin superset
// direct-through), non-boolean grants fail closed. The split
// band is numeric config: defaults 60/70, admin-retunable
// inside the settled 60-70 band, corrupt values fail closed
// with no invented split. price=null, sellable=0.
export const SHOP_ADS_SPLIT_DEFAULT = { low: 60, high: 70 } as const;

export interface ShopAdsSplit {
  low: number;
  high: number;
}

// Own-enumerable read-once: prototype-inherited fields must not
// impersonate a declaration (an inherited virtual_shop grant
// opened the merchant switch, an inherited split validated),
// and a throwing getter must fail closed, never crash the gate.
type OwnRead = { present: boolean; value?: unknown; unreadable?: boolean };
function ownRead(v: unknown, key: string): OwnRead {
  if (!v || typeof v !== "object" || Array.isArray(v)) return { present: false };
  let desc: PropertyDescriptor | undefined;
  try { desc = Object.getOwnPropertyDescriptor(v, key); } catch { return { present: false, unreadable: true }; }
  if (!desc || !desc.enumerable) return { present: false };
  try { return { present: true, value: (v as Record<string, unknown>)[key] }; }
  catch { return { present: false, unreadable: true }; }
}

/** Valid split config, or null when corrupt/out of band. */
export function validateShopAdsSplit(v: unknown): ShopAdsSplit | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const lowR = ownRead(v, "low");
  const highR = ownRead(v, "high");
  if (!lowR.present || !highR.present) return null;
  const low = lowR.value;
  const high = highR.value;
  if (!Number.isSafeInteger(low) || !Number.isSafeInteger(high)) return null;
  const lo = low as number;
  const hi = high as number;
  // Settled band: platform share stays within 60-70%.
  if (lo < 60 || hi > 70 || lo > hi) return null;
  return { low: lo, high: hi };
}

export function decideShopAdsAction(input: {
  action?: unknown;
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  /** Admin-set split config; undefined = defaults 60/70. */
  split?: unknown;
}) {
  const splitR = ownRead(input, "split");
  const split =
    (!splitR.present || splitR.value === undefined) && !splitR.unreadable
      ? { ...SHOP_ADS_SPLIT_DEFAULT }
      : splitR.unreadable
        ? null
        : validateShopAdsSplit(splitR.value);
  const base = {
    extra_fee: true as const,
    price: null as null,
    purchasable: false as const,
  };
  if (!split) {
    return { ...base, allowed: false as const, reason: "shop_ads_split_invalid" as const, feature: undefined, platform_share_pct: null, merchant_share_pct: null };
  }
  const shares = {
    platform_share_pct: split,
    merchant_share_pct: { low: 100 - split.high, high: 100 - split.low },
  };
  const action = ownRead(input, "action").value;
  if (action === "buy") {
    // Basic/free: every ordinary user may buy goods.
    return { allowed: true as const, reason: null, feature: "virtual_buy", extra_fee: false as const, price: null as null, purchasable: false as const, ...shares };
  }
  const feature =
    action === "open_shop" ? "virtual_shop" : action === "place_ad" ? "virtual_ads" : null;
  if (!feature) {
    return { ...base, allowed: false as const, reason: "invalid_shop_ads_action" as const, feature: undefined, ...shares };
  }
  const ent = ownRead(input, "entitlements").value;
  const granted = ownRead(ent, feature);
  const allowed =
    ownRead(input, "role").value === "admin" ||
    (granted.present && granted.value === true);
  return {
    ...base,
    allowed,
    reason: allowed ? null : ("merchant_switch_off" as const),
    feature,
    ...shares,
  };
}
