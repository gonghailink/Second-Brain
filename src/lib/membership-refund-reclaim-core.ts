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
import { packKeyOfSku, dataPackFeature } from "./membership-data-pack-grant-core";
import { merchantFeatureOfSku } from "./virtual-shop-ads-core";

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

export function planRefundReclaim(input: {
  sku: unknown; feature_key?: unknown;
}) {
  const sku = typeof input.sku === "string" ? input.sku : "";
  const featureKey = typeof input.feature_key === "string"
    ? input.feature_key : "";
  const base = {
    sku, price: null, sellable: 0 as const,
    data_deleted: false as const,
  };
  if (sku.startsWith("tier:")) {
    const tier = sku.slice("tier:".length);
    const features = TIER_RECLAIM_FEATURES[tier];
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
  if (plan.revoke_features.length === 0) return false;
  return otherOrders.some((o) => {
    if (o.status !== "paid" && o.status !== "fulfilled") return false;
    const other = planRefundReclaim({
      sku: o.sku, feature_key: o.feature_key,
    });
    return other.revoke_features.some((f) =>
      plan.revoke_features.includes(f));
  });
}
