// Three-tier pricing master table (掌舵人 2026-12-23): ordinary
// users buy goods + single chat only, no data interface; middle
// tier gets 万物互联 (IoT connect — placed in the middle because
// it attracts the ecosystem) + 1G pooled, developed-country anchor
// USD 20-30/month (they do not feel 二三十美刀); advanced tier
// gets data interface + IoT + matrix group chat (group chat is a
// paid feature — free can only single-chat, no matrix building)
// + 10G (土豪自我感觉良好的容量, 显示大方用不完, pooled),
// anchor USD 50-60/month. 暂定总表对齐 2026-12-23: 群数
// 普通0/中等1/高等10 (GROUP_QUOTAS 单一来源), 中等自带数据源,
// 高等可用我们的数据 (卖功能, 只有高级才卖数据); 价格根据
// 发达国家水平和大厂价格设定有竞争力价格, 用户母舰落地生根
// 离不开我们时再升价 (须批准, 永不自动).
// Virtual-world shop and ad slots are extra-charge addons on top
// of every tier, never bundled. Anchors are candidates, not final
// prices: price stays null, nothing purchasable until 掌舵人
// opens payment; region basis is billing country, never IP alone.
import { DEVELOPED_ANCHOR_BAND_USD_MONTHLY } from "./price-anchor-core";
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";
import { GROUP_QUOTAS } from "./group-quota-core";

export const ADVANCED_ANCHOR_BAND_USD_MONTHLY = { low: 50, high: 60 } as const;

const MiB = 1024 * 1024;

export function planTierPricingTable() {
  const tier = (
    name: string, label_zh: string, storage: number,
    features: Record<string, boolean>,
    band: { low: number; high: number } | null,
    group_quota: number, data_source: string,
  ) => ({
    tier: name,
    label_zh,
    storage_quota_bytes: storage,
    group_quota,
    data_source,
    allocation: name === "ordinary" ? "single_repo" : "pooled_logical",
    features,
    candidate_anchor_band_usd_monthly: band,
    anchor_is_final_price: false,
    price: null,
    purchasable: false,
  });
  return {
    ok: true as const,
    state: "price_pending" as const,
    currency: "USD" as const,
    pricing_basis: "developed_country_income",
    pricing_strategy: {
      basis: "developed_country_and_big_tech_reference",
      competitive: true,
      adjustable: true,
      raise_after_rooting: true,
      auto_raise: false,
      requires_approval: true,
    },
    region_basis: "billing_country",
    ip_alone_sufficient: false,
    annual: {
      months_paid: PRICE_FEEL_ANNUAL.months_paid,
      months_used: PRICE_FEEL_ANNUAL.months_granted,
    },
    tiers: [
      tier("ordinary", "普通用户", 4 * MiB, {
        buy_goods: true, single_chat: true, group_chat: false,
        iot_connect: false, data_interface: false, matrix_group_chat: false,
      }, null, GROUP_QUOTAS.basic, "none"),
      tier("middle", "中等用户", 1024 * MiB, {
        buy_goods: true, single_chat: true, group_chat: true,
        iot_connect: true, data_interface: false, matrix_group_chat: false,
      }, {
        low: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.low,
        high: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.high,
      }, GROUP_QUOTAS.medium, "self_brought"),
      tier("advanced", "高级用户", 10 * 1024 * MiB, {
        buy_goods: true, single_chat: true, group_chat: true,
        iot_connect: true, data_interface: true, matrix_group_chat: true,
      }, { ...ADVANCED_ANCHOR_BAND_USD_MONTHLY }, GROUP_QUOTAS.advanced, "ours"),
    ],
    addons: [
      { sku: "virtual_shop", label_zh: "虚拟世界店铺", extra_charge: true, included_in_tiers: [] as string[], price: null, purchasable: false },
      { sku: "virtual_ads", label_zh: "广告位", extra_charge: true, included_in_tiers: [] as string[], price: null, purchasable: false },
    ],
    price: null,
    purchasable: false,
  };
}
