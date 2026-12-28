// Package 8 details (指挥官 CMD053 答 LIUDI079, 2026-12-23):
// data quota / BYO-source security / IoT device count / free
// abuse control / upgrade-downgrade-refund / trial+annual /
// shop-ads split / junshi boundary. Copy says generous+decent,
// cost never exposed. Read-only plan, price=null.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";

export function planPackageDetails() {
  return {
    ok: true as const,
    items: [
      { key: "data_quota", label_zh: "数据接口配额", advanced_only: true,
        by_call_volume_tiers: true,
        over_quota: "throttle_no_extra_charge_first", bus_protect: true },
      { key: "byo_source_security", label_zh: "自带数据源安全",
        keys_in: "user_layer", keys_on_bus: false,
        reject: ["ssrf", "private_network", "credentials"] },
      { key: "iot_device_count", label_zh: "万物互联设备数",
        devices: { free: Q.free.iot_device_quota, entry: Q.entry.iot_device_quota, medium: Q.medium.iot_device_quota, advanced: Q.advanced.iot_device_quota } },
      { key: "free_abuse_control", label_zh: "免费滥用风控",
        one_email_one_account: true, storage_cap_mib: Q.free.storage_quota_bytes / (1024 * 1024),
        rate_limited: true, freeze_with_audit: true },
      { key: "upgrade_downgrade_refund", label_zh: "升降级退款",
        upgrade: "immediate_prorated", downgrade: "at_expiry",
        refund: "revoke_readonly_export" },
      { key: "trial_annual", label_zh: "试用与年付",
        advanced_trial_days: 7, annual_pay_months: 10, annual_use_months: 12 },
      { key: "shop_ads_split", label_zh: "店铺广告分成",
        platform_share_pct: { low: 60, high: 70 }, extra_charge: true },
      { key: "junshi_boundary", label_zh: "军师边界",
        junshi_sold: false, data_only: true,
        advanced_includes_junshi_analysis: true },
    ],
    copy: { generous_decent: true, cost_exposed: false },
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
