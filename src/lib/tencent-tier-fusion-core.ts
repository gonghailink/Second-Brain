// Tencent-style membership switches fused into the three tiers
// (掌舵人 2026-12-23: 腾讯类型会员数据功能融合到档位里面 —
// switch-charging is the form, the three tiers are the soul;
// not a separate system). Ordinary: buy goods + single chat,
// no data interface, 4MiB. Medium: 万物互联 (iot_connect, put
// at medium to attract the ecosystem) + 1GiB pooled, anchor
// USD 20-30. Advanced: data interface + 万物互联 + matrix
// group chat, anchor USD 50-60; data switch on only for those
// who open it, filtering non-data advanced users off the bus
// data face. Shop/ads stay merchant extra-fee switches.
// Mechanism only: price null, nothing purchasable/sellable (sellable=0), anchors are
// candidate bands not final prices. Non-boolean entitlements
// fail closed; admin direct-through (superset).
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";

export const TENCENT_TIER_SWITCHES = [
  { feature: "virtual_buy", label_zh: "购买商品", min_tier: "ordinary", extra_fee: false },
  { feature: "single_chat", label_zh: "单聊", min_tier: "ordinary", extra_fee: false },
  { feature: "storage_expanded", label_zh: "储存扩容1G", min_tier: "medium", extra_fee: false },
  { feature: "iot_connect", label_zh: "万物互联", min_tier: "medium", extra_fee: false },
  { feature: "data_sale", label_zh: "数据接口", min_tier: "advanced", extra_fee: false },
  { feature: "matrix_social", label_zh: "矩阵群聊", min_tier: "advanced", extra_fee: false },
  { feature: "advanced_charts", label_zh: "高级线图", min_tier: "advanced", extra_fee: false },
  { feature: "byo_key_ai", label_zh: "自带Key AI", min_tier: "advanced", extra_fee: false },
  { feature: "platform_compute", label_zh: "平台算力", min_tier: "advanced", extra_fee: false },
  { feature: "virtual_shop", label_zh: "虚拟世界店铺", min_tier: "merchant_extra", extra_fee: true },
  { feature: "virtual_ads", label_zh: "广告位", min_tier: "merchant_extra", extra_fee: true },
] as const;

const TIERS = [
  { tier: "ordinary", label_zh: "普通", storage_bytes: Q.free.storage_quota_bytes, anchor_usd_month: [0, 0] },
  { tier: "medium", label_zh: "中等", storage_bytes: Q.medium.storage_quota_bytes, anchor_usd_month: [20, 30] },
  { tier: "advanced", label_zh: "高级", storage_bytes: Q.advanced.storage_quota_bytes, anchor_usd_month: [50, 60] },
] as const;

export function planTencentTierFusion(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
}) {
  const isAdmin = input?.role === "admin";
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const switches = TENCENT_TIER_SWITCHES.map((s) => {
    const allowed = isAdmin || s.min_tier === "ordinary" || ent[s.feature] === true;
    return {
      ...s,
      allowed,
      ...(allowed ? {} : { reason: s.extra_fee ? "merchant_switch_off" : "tier_switch_off" }),
      price: null,
      purchasable: false,
      sellable: 0 as const,
    };
  });
  const has = (tier: string) =>
    switches.some((s) => s.min_tier === tier && !s.extra_fee && ent[s.feature] === true);
  const current_tier = isAdmin
    ? "admin_superset"
    : has("advanced")
      ? "advanced"
      : has("medium")
        ? "medium"
        : "ordinary";
  return {
    ok: true as const,
    state: "price_pending" as const,
    switch_model: "tencent_style_switches_fused_into_tiers" as const,
    separate_system: false as const,
    current_tier,
    tiers: TIERS.map((t) => ({
      ...t,
      anchor_usd_month: [...t.anchor_usd_month],
      switches: switches.filter((s) => s.min_tier === t.tier).map((s) => s.feature),
      price: null,
      purchasable: false,
      sellable: 0 as const,
    })),
    switches,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
