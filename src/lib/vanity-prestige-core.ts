// Vanity prestige display (掌舵人 2026-12-23: 我们够大方又够体面,
// 满足他们的虚荣心; 10G简直是土豪自我感觉良好的容量, 适合奢侈
// 不缺钱的人使用; 一切都是自我感觉). Display face only: generous
// numbers shown big (capacity visible, group quota visible), pooled
// physical cost stays internal. price=null, purchasable=false until
// payment opens. Tier from entitlements, never self-declared.
import { resolveTier } from "./tier-access-core";
import {
  defaultTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";

// Capacity/group numbers derive from the admin-persisted tier
// config (数值配置储存消费, 改数值不发版); no config =
// defaults (4MB/1GB/10GB, groups 0/1/10). Capacity label is
// exact-only, same rule as the package page: clean GB/MB keep
// the short label, anything else shows exact bytes.
function capacityLabel(bytes: number): string {
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb && (bytes * 10) % gb === 0) {
    const v = bytes / gb;
    return `${Number.isInteger(v) ? v : v.toFixed(1)} GB`;
  }
  if (bytes >= mb && bytes % mb === 0) return `${bytes / mb} MB`;
  return `${bytes} 字节`;
}

function tiersFromConfig(config?: TierConfig | null) {
  const cfg = config ?? defaultTierConfig();
  const basic = cfg.tiers.free;
  const medium = cfg.tiers.medium;
  const advanced = cfg.tiers.advanced;
  const mediumLabel = capacityLabel(medium.storage_quota_bytes);
  const advancedLabel = capacityLabel(advanced.storage_quota_bytes);
  return [
    { tier: "basic", label_zh: "普通", capacity_bytes: basic.storage_quota_bytes, capacity_label: capacityLabel(basic.storage_quota_bytes), group_quota: basic.group_quota, prestige_score: 1, prestige_label_zh: "基础体面", badge_zh: "单聊 · 购买商品" },
    { tier: "medium", label_zh: "中等", capacity_bytes: medium.storage_quota_bytes, capacity_label: mediumLabel, group_quota: medium.group_quota, prestige_score: 5, prestige_label_zh: "大方体面", badge_zh: `${mediumLabel} 随便用 · ${medium.group_quota} 个群 · 万物互联` },
    { tier: "advanced", label_zh: "高级", capacity_bytes: advanced.storage_quota_bytes, capacity_label: advancedLabel, group_quota: advanced.group_quota, prestige_score: 10, prestige_label_zh: "土豪体面", badge_zh: `奢侈不缺钱 · ${advancedLabel} · ${advanced.group_quota} 个群 · 数据秘密` },
  ] as const;
}

export function planVanityPrestige(grants: {
  iot_connect?: boolean;
  data_interface?: boolean;
  admin?: boolean;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
  /** Where config came from (resolveTierConfig); default derives. */
  config_source?: "stored" | "default";
} = {}) {
  const TIERS = tiersFromConfig(grants.config);
  for (const k of ["iot_connect", "data_interface", "admin"] as const) {
    if (grants[k] !== undefined && typeof grants[k] !== "boolean")
      throw new Error("bad_vanity_prestige_input");
  }
  if (grants.config_source !== undefined &&
      grants.config_source !== "stored" && grants.config_source !== "default")
    throw new Error("bad_vanity_prestige_input");
  const currentTier = resolveTier(grants);
  const tiers = TIERS.map((t) => ({ ...t, price: null, purchasable: false }));
  return {
    ok: true as const,
    state: "price_pending" as const,
    display_generous: true,
    capacity_visible: true,
    group_quota_visible: true,
    prestige_display: true,
    tiers,
    // Source/version exposed like group_quota so the frontend
    // can tell admin-retuned numbers from defaults and pin
    // the version (数值不写死, 改数值不发版).
    config_source: grants.config_source ?? (grants.config ? "stored" : "default"),
    config_version: grants.config?.version ?? 0,
    current_tier: currentTier,
    current: tiers.find((t) => t.tier === currentTier)!,
    price: null,
    purchasable: false,
  };
}
