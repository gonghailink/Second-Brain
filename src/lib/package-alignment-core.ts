// Package complete-alignment acceptance (掌舵人 2026-12-23
// 15:34–16:04 四档理顺, supersedes 三档定版): one verifier
// cross-checking every package face against the four-tier
// single truth — 免费4M普通 / 入门300M个人自选1源2台 /
// 中级1G入门开发者互联5台1群 / 高级10G体量开发者厂商
// 100台10群所有数据按类单买API; 功能超集递进, 数据接口
// 选择性单买, anchors candidates only, price=null.
import { planTierPricingTable } from "./tier-pricing-table-core";
import { planSellFunctionDataSecret } from "./sell-function-data-secret-core";
import { planPriceAdjustment } from "./price-adjustment-core";
import { TENCENT_TIER_SWITCHES } from "./tencent-tier-fusion-core";
import { PACKAGE_FOUR_TIER_QUOTAS as Q, planPackageFourTier } from "./package-four-tier-core";
import { planAutoTier } from "./membership-auto-tier-core";
import { defaultFlexiblePricing } from "./flexible-pricing-core";
const ORDER = ["free", "entry", "medium", "advanced"] as const;
const LABELS: Record<string, string> = { free: "4M", entry: "300M", medium: "1G", advanced: "10G" };
export function planPackageAlignment() {
  const table = planTierPricingTable();
  const secret = planSellFunctionDataSecret();
  const adjust = planPriceAdjustment();
  const four = planPackageFourTier();
  const reg = planAutoTier({ event: "register", userId: "align-check" });
  const up = planAutoTier({ event: "payment_succeeded", userId: "align-check", currentTier: "free", targetTier: "medium", paymentVerified: true });
  const flex = defaultFlexiblePricing();
  const t = four.tiers;
  const superset = t.every((x, i) => i === 0 || (t[i - 1].features as string[]).every((f) => (x.features as string[]).includes(f)));
  const checks = [
    { name: "four_tiers_single_truth", pass: t.length === 4 && ORDER.every((n, i) => t[i].tier === n && t[i].storage_quota_bytes === Q[n].storage_quota_bytes && t[i].iot_device_quota === Q[n].iot_device_quota && t[i].group_quota === Q[n].group_quota) },
    { name: "storage_4m_300m_1g_10g", pass: ORDER.map((n) => LABELS[n]).join() === "4M,300M,1G,10G" && t[1].storage_quota_bytes === 300 * 1024 * 1024 },
    { name: "devices_0_2_5_100", pass: t.map((x) => x.iot_device_quota).join() === "0,2,5,100" },
    { name: "groups_0_0_1_10", pass: t.map((x) => x.group_quota).join() === "0,0,1,10" },
    { name: "anchors_entry_medium_advanced", pass: t[0].candidate_anchor_band_usd_monthly === null && t[1].candidate_anchor_band_usd_monthly?.low === 9 && t[1].candidate_anchor_band_usd_monthly?.high === 15 && t[2].candidate_anchor_band_usd_monthly?.low === 20 && t[2].candidate_anchor_band_usd_monthly?.high === 30 && t[3].candidate_anchor_band_usd_monthly?.low === 50 && t[3].candidate_anchor_band_usd_monthly?.high === 60 },
    { name: "superset_rule", pass: four.superset_rule === true && superset },
    { name: "data_selective_single_buy", pass: t[1].data.mode === "choose_one_source" && t[2].data.selective_single_buy === true && t[3].data.selective_single_buy === true && t[3].data.api === true && secret.tiers[2].our_data_access === true },
    { name: "addons_extra_charge", pass: table.addons.length === 2 && table.addons.every((a) => a.extra_charge && a.included_in_tiers.length === 0) },
    { name: "price_adjustable_rooted_raise", pass: adjust.adjustable && !adjust.hardcoded_price && adjust.raise_requires_rooted && !adjust.auto_raise },
    { name: "tencent_switches_fused", pass: TENCENT_TIER_SWITCHES.length > 0 },
    { name: "auto_tier_register_free_paid_upgrade", pass: reg.ok && reg.tier === "free" && reg.storage_quota_bytes === Q.free.storage_quota_bytes && up.ok && up.tier === "medium" && up.storage_quota_bytes === Q.medium.storage_quota_bytes && up.iot_device_quota === 5 && up.price === null && !up.purchasable },
    { name: "flexible_pricing_four_tiers_unset", pass: Object.keys(flex.tier_monthly_cents).join() === ORDER.join() && flex.tier_monthly_cents.free === 0 && ORDER.slice(1).every((n) => flex.tier_monthly_cents[n] === null) && flex.sellable === 0 },
    { name: "price_null_everywhere", pass: four.price === null && !four.purchasable && t.every((x) => x.price === null && !x.purchasable) },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    tiers: t.map((x) => ({
      tier: x.tier, label_zh: x.label_zh, audience_zh: x.audience_zh,
      storage_label: LABELS[x.tier], storage_quota_bytes: x.storage_quota_bytes,
      iot_device_quota: x.iot_device_quota, group_quota: x.group_quota,
      anchor: x.candidate_anchor_band_usd_monthly, price: null, purchasable: false,
    })),
    price: null, purchasable: false,
  };
}
