// Package complete-alignment acceptance (掌舵人 2026-12-23 套餐
// 定版): one verifier cross-checking every package face — tier
// table, group quota 0/1/10, storage 4M/1G/10G pooled, anchors
// 20-30 / 50-60 (candidates, price=null), shop/ads extra-charge
// addons, data only to advanced, competitive adjustable price.
// Any drift makes aligned=false; nothing purchasable.
import { planTierPricingTable } from "./tier-pricing-table-core";
import { GROUP_QUOTAS } from "./group-quota-core";
import { planSellFunctionDataSecret } from "./sell-function-data-secret-core";
import { planPriceAdjustment } from "./price-adjustment-core";
import { TENCENT_TIER_SWITCHES } from "./tencent-tier-fusion-core";

const MiB = 1024 * 1024;
export function planPackageAlignment() {
  const table = planTierPricingTable();
  const secret = planSellFunctionDataSecret();
  const adjust = planPriceAdjustment();
  const t = table.tiers;
  const checks = [
    { name: "three_tiers", pass: t.length === 3 && t[0].tier === "ordinary" && t[1].tier === "middle" && t[2].tier === "advanced" },
    { name: "storage_4m_1g_10g", pass: t[0].storage_quota_bytes === 4 * MiB && t[1].storage_quota_bytes === 1024 * MiB && t[2].storage_quota_bytes === 10 * 1024 * MiB },
    { name: "groups_0_1_10", pass: GROUP_QUOTAS.basic === 0 && GROUP_QUOTAS.medium === 1 && GROUP_QUOTAS.advanced === 10 },
    { name: "anchors_20_30_50_60", pass: t[0].candidate_anchor_band_usd_monthly === null && t[1].candidate_anchor_band_usd_monthly?.low === 20 && t[1].candidate_anchor_band_usd_monthly?.high === 30 && t[2].candidate_anchor_band_usd_monthly?.low === 50 && t[2].candidate_anchor_band_usd_monthly?.high === 60 },
    { name: "iot_middle_data_advanced", pass: !t[0].features.iot_connect && t[1].features.iot_connect && !t[1].features.data_interface && t[2].features.data_interface && t[2].features.matrix_group_chat },
    { name: "addons_extra_charge", pass: table.addons.length === 2 && table.addons.every((a) => a.extra_charge && a.included_in_tiers.length === 0) },
    { name: "data_advanced_only", pass: secret.tiers[0].our_data_access === false && secret.tiers[1].our_data_access === false && secret.tiers[2].our_data_access === true },
    { name: "price_adjustable_rooted_raise", pass: adjust.adjustable && !adjust.hardcoded_price && adjust.raise_requires_rooted && !adjust.auto_raise },
    { name: "tencent_switches_fused", pass: TENCENT_TIER_SWITCHES.length > 0 },
    { name: "price_null_everywhere", pass: table.price === null && !table.purchasable && t.every((x) => x.price === null && !x.purchasable) },
  ];
  const labels = ["4M", "1G", "10G"];
  const groups = [GROUP_QUOTAS.basic, GROUP_QUOTAS.medium, GROUP_QUOTAS.advanced];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    tiers: t.map((x, i) => ({
      tier: x.tier, label_zh: x.label_zh, storage_label: labels[i],
      group_quota: groups[i],
      anchor: x.candidate_anchor_band_usd_monthly,
      price: null, purchasable: false,
    })),
    price: null,
    purchasable: false,
  };
}
