// Three-tier pricing master table (掌舵人 2026-12-23): ordinary
// users buy goods + single chat only, no data interface; middle
// tier gets 万物互联 (IoT connect — placed in the middle because
// it attracts the ecosystem) + 1G pooled, developed-country anchor
// USD 20-30/month (they do not feel 二三十美刀); advanced tier
// gets data interface + IoT + matrix group chat (group chat is a
// paid feature — free can only single-chat, no matrix building)
// + 10G generous pooled (用不完), anchor USD 50-60/month once advanced features stack.
// Virtual-world shop and ad slots are extra-charge addons on top
// of every tier, never bundled. Anchors are candidates, not final
// prices: price stays null, nothing purchasable until 掌舵人
// opens payment; region basis is billing country, never IP alone.
import { DEVELOPED_ANCHOR_BAND_USD_MONTHLY } from "./price-anchor-core";
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";

export const ADVANCED_ANCHOR_BAND_USD_MONTHLY = { low: 50, high: 60 } as const;

const MiB = 1024 * 1024;

export function planTierPricingTable() {
  const tier = (
    name: string, label_zh: string, storage: number,
    features: Record<string, boolean>,
    band: { low: number; high: number } | null,
  ) => ({
    tier: name,
    label_zh,
    storage_quota_bytes: storage,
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
    region_basis: "billing_country",
    ip_alone_sufficient: false,
    annual: {
      months_paid: PRICE_FEEL_ANNUAL.months_paid,
      months_used: PRICE_FEEL_ANNUAL.months_granted,
    },
    tiers: [
      tier("ordinary", "普通用户", 4 * MiB, {
        buy_goods: true, single_chat: true,
        iot_connect: false, data_interface: false, matrix_group_chat: false,
      }, null),
      tier("middle", "中等用户", 1024 * MiB, {
        buy_goods: true, single_chat: true,
        iot_connect: true, data_interface: false, matrix_group_chat: false,
      }, {
        low: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.low,
        high: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.high,
      }),
      tier("advanced", "高级用户", 10 * 1024 * MiB, {
        buy_goods: true, single_chat: true,
        iot_connect: true, data_interface: true, matrix_group_chat: true,
      }, { ...ADVANCED_ANCHOR_BAND_USD_MONTHLY }),
    ],
    addons: [
      { sku: "virtual_shop", label_zh: "虚拟世界店铺", extra_charge: true, included_in_tiers: [] as string[], price: null, purchasable: false },
      { sku: "virtual_ads", label_zh: "广告位", extra_charge: true, included_in_tiers: [] as string[], price: null, purchasable: false },
    ],
    price: null,
    purchasable: false,
  };
}
