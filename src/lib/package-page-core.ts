// Package page display (套餐页展示, 掌舵人 2026-12-23 套餐暂定):
// the three tiers as display cards — 普通 4MB/0群/单聊, 中等
// 1GB/1群/万物互联+自带数据源 (anchor USD 20-30), 高级
// 10GB/10群/数据接口+矩阵群聊 (anchor USD 50-60, 土豪体面).
// Derived from the tier pricing master table (single source);
// adds card checklist, current-tier highlight and a disabled CTA.
// Anchors are candidates, never final prices: price=null,
// purchasable=false until 掌舵人 opens payment.
import { planTierPricingTable } from "./tier-pricing-table-core";

const CHECKLIST: Array<[string, string]> = [
  ["buy_goods", "购买商品"],
  ["single_chat", "单聊"],
  ["group_chat", "群聊"],
  ["iot_connect", "万物互联"],
  ["data_interface", "数据接口（我们的数据）"],
  ["matrix_group_chat", "矩阵群聊"],
];

const CAPACITY_LABEL: Record<string, string> = {
  ordinary: "4 MB",
  middle: "1 GB",
  advanced: "10 GB",
};

export interface PackagePageInput {
  admin?: boolean;
  iot_connect?: boolean;
  data_interface?: boolean;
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
        ? "middle"
        : "ordinary";
  const table = planTierPricingTable();
  const cards = table.tiers.map((t) => {
    const is_current = t.tier === current_tier;
    return {
      tier: t.tier,
      label_zh: t.label_zh,
      capacity_label: CAPACITY_LABEL[t.tier],
      storage_quota_bytes: t.storage_quota_bytes,
      group_quota: t.group_quota,
      data_source: t.data_source,
      candidate_anchor_band_usd_monthly: t.candidate_anchor_band_usd_monthly,
      anchor_is_final_price: false as const,
      checklist: CHECKLIST.map(([key, label_zh]) => ({
        key,
        label_zh,
        included: t.features[key] === true,
      })),
      recommended: t.tier === "middle",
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
    annual: table.annual,
    addons: table.addons,
    price: null,
    purchasable: false as const,
  };
}
