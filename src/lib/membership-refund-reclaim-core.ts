// Refund reclaim full chain (退款回收执法 2026-12-23): the
// refund callback only revoked a single advanced feature, so
// a tier order (sku tier:<tier>) refunded with NO switch
// revoked — iot/storage/data stayed on after the money went
// back — while a data-pack or merchant refund wrongly ran
// the tier downgrade ledger row. This core is the single
// plan for what a refund reclaims: tier refunds revoke the
// tier's switches and downgrade to free readonly+export
// (data kept, deletion lifecycle owns the rest); pack and
// merchant refunds revoke only their own entitlement and
// never touch the tier; a legacy advanced-feature order
// revokes that feature; unknown sku reclaims nothing and
// says so (reclaim_unknown) instead of guessing. A second
// still-paid order covering the same entitlement keeps it
// alive (covered_by_other_order, decided by the caller from
// the orders ledger). price=null, sellable=0, no money moves
// in the mother — provider refund stays reserved.
//
// Own-face: inputs are read as own-enumerable snapshots, each
// declared field exactly once. A prototype-inherited sku used
// to impersonate a tier refund (revoking switches and
// downgrading a member nobody refunded), a null input or
// throwing getter crashed the plan after the batch10 caller
// had already flipped the order to refunded (half-applied
// refund, no revoke, no audit), ghost keys (sellable/price)
// were silently swallowed, and an inherited status/sku on a
// covering-order row impersonated another paid order keeping
// the entitlement alive. Inherited fields never enter the
// snapshot; undeclared, non-enumerable or symbol keys make
// the plan reclaim_unknown and reclaim nothing by name.
import { packKeyOfSku, dataPackFeature } from "./membership-data-pack-grant-core";
import { merchantFeatureOfSku } from "./virtual-shop-ads-core";
import { hasLoneSurrogate } from "../text/chunk";

// Tier switch sets mirror the gates that read them:
// entry = iot only, medium adds storage expansion,
// advanced adds the data interface (trial_apply grants the
// same advanced trio).
export const TIER_RECLAIM_FEATURES: Record<string, string[]> = {
  entry: ["iot_connect"],
  medium: ["iot_connect", "storage_expanded"],
  advanced: ["iot_connect", "storage_expanded", "data_interface"],
};

const ADVANCED_FEATURES = new Set([
  "matrix_social", "data_sale", "byo_key_ai", "platform_compute",
  "advanced_charts", "storage_expanded", "virtual_shop",
  "virtual_ads", "iot_connect", "data_interface", "task_center",
]);

const DECLARED = new Set(["sku", "feature_key"]);

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key or a throwing
 * getter. Inherited fields are absent, never impersonating. */
function snapshotInput(
  input: unknown,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !DECLARED.has(key)) return null;
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

/** Read one field only if it is an own enumerable property;
 * inherited or non-enumerable reads as absent. A throwing
 * getter propagates for the caller to skip the row. */
function ownField(obj: object, key: string): unknown {
  const desc = Object.getOwnPropertyDescriptor(obj, key);
  if (!desc || !desc.enumerable) return undefined;
  return (obj as Record<string, unknown>)[key];
}

export function planRefundReclaim(input: {
  sku: unknown; feature_key?: unknown;
}) {
  // Stored sku/feature_key are producer-shaped identifiers:
  // overlong or lone-surrogate values are not echoed back
  // (UTF-8 encoding would rewrite them to U+FFFD and
  // collide with a replacement-char sku) and reclaim
  // nothing by name. A malformed input shape (null, ghost
  // keys, throwing getter, inherited-only sku) likewise
  // reclaims nothing and says reclaim_unknown.
  const boundedId = (v: unknown): string =>
    typeof v === "string" && v.length <= 128 && !hasLoneSurrogate(v)
      ? v : "";
  const snap = snapshotInput(input);
  const sku = snap ? boundedId(snap.sku) : "";
  const featureKey = snap ? boundedId(snap.feature_key) : "";
  const base = {
    sku, price: null, sellable: 0 as const, purchasable: false as const,
    data_deleted: false as const,
  };
  if (sku.startsWith("tier:")) {
    const tier = sku.slice("tier:".length);
    // Own keys only: tier:toString / tier:constructor /
    // tier:__proto__ must not resolve through the prototype
    // chain — the inherited value is truthy but not
    // iterable, and spreading it threw after the caller had
    // already flipped the order to refunded, leaving a
    // half-applied refund with no revoke and no audit row.
    const features = Object.hasOwn(TIER_RECLAIM_FEATURES, tier)
      ? TIER_RECLAIM_FEATURES[tier] : undefined;
    if (features) {
      return {
        ...base, kind: "tier" as const, tier,
        revoke_features: [...features],
        downgrade_to_free: true,
        readonly_export: true,
        reclaim_unknown: false,
      };
    }
  }
  const pack = packKeyOfSku(sku);
  if (pack) {
    return {
      ...base, kind: "data_pack" as const, tier: null,
      revoke_features: [dataPackFeature(pack)],
      downgrade_to_free: false,
      readonly_export: false,
      reclaim_unknown: false,
    };
  }
  const merchant = merchantFeatureOfSku(sku);
  if (merchant) {
    return {
      ...base, kind: "merchant" as const, tier: null,
      revoke_features: [merchant],
      downgrade_to_free: false,
      readonly_export: false,
      reclaim_unknown: false,
    };
  }
  const feature = ADVANCED_FEATURES.has(featureKey) ? featureKey
    : ADVANCED_FEATURES.has(sku) ? sku : null;
  if (feature) {
    return {
      ...base, kind: "feature" as const, tier: null,
      revoke_features: [feature],
      downgrade_to_free: false,
      readonly_export: false,
      reclaim_unknown: false,
    };
  }
  return {
    ...base, kind: "unknown" as const, tier: null,
    revoke_features: [] as string[],
    downgrade_to_free: false,
    readonly_export: false,
    reclaim_unknown: true,
  };
}

// Covering-order check: another paid/fulfilled order whose
// reclaim plan intersects this refund's features (or is any
// tier order when this is a tier refund) keeps the
// entitlement alive — refunding one of two covering orders
// must not switch the member off.
export function refundCoveredByOtherOrder(
  plan: ReturnType<typeof planRefundReclaim>,
  otherOrders: { sku?: unknown; feature_key?: unknown; status?: unknown }[],
): boolean {
  // The plan and each covering row are producer shapes read
  // own-enumerable exactly once: a string revoke_features
  // must not substring-match, an inherited status/sku must
  // not impersonate a covering paid order, and a null row or
  // throwing getter must not crash the refund after the
  // order already flipped. The caller queries LIMIT 50;
  // scan is capped well above that.
  let revoke: string[];
  try {
    if (!plan || typeof plan !== "object" || Array.isArray(plan))
      return false;
    const raw = ownField(plan, "revoke_features");
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 64)
      return false;
    revoke = [];
    for (let i = 0; i < raw.length; i++) {
      const desc = Object.getOwnPropertyDescriptor(raw, String(i));
      if (!desc || !desc.enumerable) return false;
      const f = raw[i];
      if (typeof f !== "string" || !f || f.length > 128 ||
          hasLoneSurrogate(f)) return false;
      revoke.push(f);
    }
  } catch {
    return false;
  }
  if (!Array.isArray(otherOrders)) return false;
  const rows = otherOrders.slice(0, 1000);
  return rows.some((o) => {
    try {
      if (!o || typeof o !== "object" || Array.isArray(o)) return false;
      const status = ownField(o, "status");
      if (status !== "paid" && status !== "fulfilled") return false;
      const other = planRefundReclaim({
        sku: ownField(o, "sku"),
        feature_key: ownField(o, "feature_key"),
      });
      return other.revoke_features.some((f) => revoke.includes(f));
    } catch {
      return false;
    }
  });
}
