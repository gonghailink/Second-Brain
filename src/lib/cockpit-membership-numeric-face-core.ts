// Cockpit membership numeric face (驾驶舱会员数值面,
// 掌舵人 2026-12-23 16:29-16:30: 所有档次的数值都不要写死,
// 后期直接修改数值而不需要重新发布版本). The cockpit rows
// derive every number from the admin tier config, never from
// hardcoded constants: capacity / IoT devices / groups /
// data-source quota / price all flow from config, so an admin
// edit shows on the face without a release. A tampered config
// (silent edit, audit replay mismatch) fails closed: no rows,
// no fake numbers. price=null, purchasable=false, sellable=0
// until payment opening (reserved).
import {
  defaultTierConfig,
  tierConfigInvalidReasonZh,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";
import type { PackageFourTierName } from "./package-four-tier-core";

const TIER_ORDER: PackageFourTierName[] = ["free", "entry", "medium", "advanced"];
const LABEL_ZH: Record<PackageFourTierName, string> = {
  free: "免费档",
  entry: "入门档",
  medium: "中级档",
  advanced: "高级档",
};

function capacityLabel(bytes: number): string {
  // Exact only: an admin-set byte count must never be rounded
  // away in the label (300MB+12345B is not "300 MB"). Clean
  // GB/MB values keep the short label; anything else shows the
  // exact byte count the admin set.
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb && (bytes * 10) % gb === 0) {
    const v = bytes / gb;
    return `${Number.isInteger(v) ? v : v.toFixed(1)} GB`;
  }
  if (bytes >= mb && bytes % mb === 0) return `${bytes / mb} MB`;
  return `${bytes} 字节`;
}

export function planCockpitMembershipNumeric(config: TierConfig) {
  // Named invalid reason, same contract as the package page
  // and tier-config face: admin can tell tamper from missing
  // config instead of guessing why the face closed.
  const verdict = validateTierConfig(config);
  if (!verdict.ok) {
    return {
      config_valid: false as const,
      config_invalid_reason: verdict.reason,
      config_invalid_reason_zh: tierConfigInvalidReasonZh(verdict.reason),
      config_version: null,
      rows: [] as never[],
      summary_zh: "档位数值配置无效，已整面关闭",
      price: null,
      purchasable: false as const,
      sellable: 0 as const,
    };
  }
  const defaults = defaultTierConfig();
  const rows = TIER_ORDER.map((tier) => {
    const v = config.tiers[tier];
    const d = defaults.tiers[tier];
    const configured =
      v.storage_quota_bytes !== d.storage_quota_bytes ||
      v.iot_device_quota !== d.iot_device_quota ||
      v.group_quota !== d.group_quota ||
      v.data_source_quota !== d.data_source_quota ||
      v.monthly_cents !== d.monthly_cents;
    const sourceZh =
      v.data_source_quota === null
        ? "全部数据"
        : v.data_source_quota === 0
          ? "无数据接口"
          : `自选${v.data_source_quota}个数据源`;
    const priceZh =
      v.monthly_cents === null ? "价格待定" : v.monthly_cents === 0 ? "免费" : `月付${(v.monthly_cents / 100).toFixed(2)}`;
    return {
      tier,
      label_zh: LABEL_ZH[tier],
      storage_quota_bytes: v.storage_quota_bytes,
      capacity_label: capacityLabel(v.storage_quota_bytes),
      iot_device_quota: v.iot_device_quota,
      group_quota: v.group_quota,
      data_source_quota: v.data_source_quota,
      monthly_cents: v.monthly_cents,
      configured,
      summary_zh: `${LABEL_ZH[tier]} ${capacityLabel(v.storage_quota_bytes)} · ${v.iot_device_quota}台设备 · ${v.group_quota}个群 · ${sourceZh} · ${priceZh}`,
      price: null,
      purchasable: false as const,
    };
  });
  const configuredCount = rows.filter((r) => r.configured).length;
  return {
    config_valid: true as const,
    config_invalid_reason: null,
    config_invalid_reason_zh: null,
    config_version: config.version,
    rows,
    summary_zh:
      configuredCount > 0
        ? `四档数值${configuredCount}档为管理员设置，改数值不发版`
        : "四档数值为默认值，管理员可设置，改数值不发版",
    price: null,
    purchasable: false as const,
    sellable: 0 as const,
  };
}
