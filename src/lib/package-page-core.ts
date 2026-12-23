// Package page display (套餐页展示, 四档 2026-12-23 16:04
// 定版): free/entry/medium/advanced cards derived from the
// four-tier plan + admin tier config — capacity/device/group
// values follow config, never hardcoded (掌舵人: 所有档次
// 数值不要写死, 后期改数值不发版). Anchors are candidates,
// never final prices: price=null, purchasable=false until
// 掌舵人 opens payment.
import { planTierPricingTable } from "./tier-pricing-table-core";
import {
  defaultTierConfig,
  planPackageFourTierWithConfig,
  type TierConfig,
} from "./membership-tier-config-core";

const CHECKLIST: Array<[string, string]> = [
  ["buy_goods", "购买商品"],
  ["single_chat", "单聊"],
  ["iot_connect", "万物互联"],
  ["group_chat", "群聊"],
  ["matrix_group_chat", "矩阵群聊"],
  ["data_api", "数据接口"],
];

function capacityLabel(bytes: number): string {
  const mib = bytes / (1024 * 1024);
  return mib >= 1024 ? `${mib / 1024} GB` : `${mib} MB`;
}

export interface PackagePageInput {
  admin?: boolean;
  iot_connect?: boolean;
  data_interface?: boolean;
  config?: TierConfig;
}

export function planPackagePage(input: PackagePageInput = {}) {
  for (const k of ["admin", "iot_connect", "data_interface"] as const) {
    if (input[k] !== undefined && typeof input[k] !== "boolean")
      throw new Error(`bad_entitlement:${k}`);
  }
  const current_tier =
    input.admin === true || (input.iot_connect === true && input.data_interface === true)
      ? "advanced"
      : input.iot_connect === true
        ? "medium"
        : "free";
  const plan = planPackageFourTierWithConfig(input.config ?? defaultTierConfig());
  const cards = plan.tiers.map((t: any) => {
    const is_current = t.tier === current_tier;
    return {
      tier: t.tier,
      label_zh: t.label_zh,
      audience_zh: t.audience_zh,
      capacity_label: capacityLabel(t.storage_quota_bytes),
      storage_quota_bytes: t.storage_quota_bytes,
      iot_device_quota: t.iot_device_quota,
      group_quota: t.group_quota,
      data_source_quota: t.data_source_quota ?? null,
      data_mode: t.data?.mode ?? null,
      candidate_anchor_band_usd_monthly: t.candidate_anchor_band_usd_monthly,
      anchor_is_final_price: false as const,
      checklist: CHECKLIST.map(([key, label_zh]) => ({
        key,
        label_zh,
        included: Array.isArray(t.features) && t.features.includes(key),
      })),
      recommended: t.tier === "medium",
      is_current,
      cta: {
        label_zh: is_current ? "当前套餐" : "价格待定",
        disabled: true as const,
      },
      price: null,
      purchasable: false as const,
    };
  });
  return {
    ok: true as const,
    state: "price_pending" as const,
    current_tier,
    cards,
    annual: planTierPricingTable().annual,
    addons: planTierPricingTable().addons,
    config_version: plan.config_version,
    config_valid: plan.config_valid,
    price: null,
    purchasable: false as const,
    sellable: 0 as const,
  };
}
