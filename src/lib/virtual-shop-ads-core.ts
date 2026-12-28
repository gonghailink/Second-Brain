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
import {
  DATA_PACK_MAX_EPOCH_MS,
  DATA_PACK_MAX_HORIZON_MS,
  validDataPackEpochMs,
} from "./membership-data-pack-grant-core";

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

// Merchant grant plan (店铺/广告付费授予): mirrors the data-pack
// grant road — price gate first (unset addon price never grants,
// 不假履约), term 1..12 months, renewal extends a still-live
// expiry and never shortens. The mother writes the same
// insert-only membership_entitlement_set truth can_use reads
// (feature virtual_shop/virtual_ads, action grant, expires_at);
// refund revoke already rides that truth. Buy stays basic/free
// and is never a grant sku.
export function merchantFeatureOfSku(sku: unknown): string | null {
  return sku === VIRTUAL_SHOP_FEATURE || sku === VIRTUAL_ADS_FEATURE ? sku : null;
}
function addMonthsUtc(ms: number, months: number): number {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}
export type MerchantGrantPlan =
  | { ok: false; reason: string }
  | { ok: true; feature: string; term_months: number;
      configured_monthly_cents: number; starts_at: number;
      expires_at: number; extends_existing: boolean };
export function planMerchantGrant(input: {
  sku: unknown; configuredMonthlyCents: unknown;
  termMonths?: unknown; nowMs: number; existingExpiresAt?: unknown;
}): MerchantGrantPlan {
  const feature = merchantFeatureOfSku(input.sku);
  if (!feature) return { ok: false, reason: "unknown_merchant_sku" };
  const cents = input.configuredMonthlyCents;
  if (cents === null || cents === undefined) return { ok: false, reason: "price_pending_no_grant" };
  if (!Number.isSafeInteger(cents) || (cents as number) <= 0) return { ok: false, reason: "price_invalid_no_grant" };
  const term = input.termMonths === undefined ? 1 : input.termMonths;
  if (!Number.isSafeInteger(term) || (term as number) < 1 || (term as number) > 12) return { ok: false, reason: "term_months_invalid" };
  if (!validDataPackEpochMs(input.nowMs)) return { ok: false, reason: "now_invalid" };
  // Extend only a producer-shaped live expiry, same bound as
  // the data-pack grant road this mirrors: one term is at
  // most 12 months and renewals stack from the live expiry,
  // so ten years of stacked max terms is the generous
  // producer horizon. A polluted far-future existing expiry
  // (year-9999 hand-edited row) used to be extended into a
  // near-permanent merchant switch; it is ignored (fresh
  // term from now), never extended and never blocks a paid
  // fulfilment.
  const existing = validDataPackEpochMs(input.existingExpiresAt) &&
    input.existingExpiresAt > input.nowMs &&
    input.existingExpiresAt <= input.nowMs + DATA_PACK_MAX_HORIZON_MS
    ? input.existingExpiresAt : null;
  const starts = existing ?? input.nowMs;
  const expires = addMonthsUtc(starts, term as number);
  if (!validDataPackEpochMs(expires) || expires <= starts ||
      expires > DATA_PACK_MAX_EPOCH_MS) {
    return { ok: false, reason: "now_invalid" };
  }
  return { ok: true, feature, term_months: term as number,
    configured_monthly_cents: cents as number, starts_at: starts,
    expires_at: expires,
    extends_existing: existing !== null };
}
