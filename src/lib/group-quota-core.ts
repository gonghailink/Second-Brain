// Group-count quota by tier (掌舵人 2026-12-23: 中等用户能开
// 群聊是有限制的, 给建一个群; 高等用户10个群, 他们可能用不了
// 那么多, 但我们可以显示得很大方). Basic single-chat only = 0
// groups, medium = 1 group, advanced = 10 groups shown generously
// (most will never use all 10; pooled cost stays tiny). Tier is
// derived from entitlements via resolveTier, never self-declared;
// non-boolean grants fail closed. Mechanism only: price=null,
// purchasable=false until 掌舵人 opens payment.
import { resolveTier, type TierName } from "./tier-access-core";
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";
import { quotaFromConfig, quotaUsedCount } from "./quota-gate-input-core";

// Default group quotas from the four-tier single truth (basic =
// free tier). Live faces pass the admin-persisted tier config
// (数值配置储存消费) so a group-count retune takes effect with
// no release; no config = these defaults.
export const GROUP_QUOTAS: Record<TierName, number> = {
  basic: Q.free.group_quota,
  medium: Q.medium.group_quota,
  advanced: Q.advanced.group_quota,
};

export function groupQuotasFromConfig(
  config?: TierConfig | null,
): Record<TierName, number> {
  if (!config) return GROUP_QUOTAS;
  // Corrupt stored quota (NaN/string/partial row) used to
  // crash here or read as unlimited headroom downstream;
  // an invalid tier quota fails closed to 0, never defaults
  // back over the admin's stored retune.
  const q = (tier: "free" | "medium" | "advanced") =>
    quotaFromConfig(config, tier, "group_quota", 0, false).quota ?? 0;
  return { basic: q("free"), medium: q("medium"),
    advanced: q("advanced") };
}

const TIER_NAMES_ZH: Record<TierName, string> = {
  basic: "普通",
  medium: "中等",
  advanced: "高级",
};

export function planGroupQuota(grants: {
  iot_connect?: unknown;
  data_interface?: unknown;
  admin?: unknown;
  groups_used?: unknown;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
  /** Where config came from (resolveTierConfig); default derives. */
  config_source?: "stored" | "default";
} = {}) {
  grants = grants && typeof grants === "object" ? grants : {};
  const quotas = groupQuotasFromConfig(grants.config);
  const currentTier = resolveTier({
    iot_connect: grants.iot_connect === true,
    data_interface: grants.data_interface === true,
    admin: grants.admin === true,
  });
  const quota = quotas[currentTier];
  const u = quotaUsedCount(grants?.groups_used);
  const groupsUsed = u.used;
  const remaining = Math.max(0, quota - groupsUsed);
  // Corrupt used count refuses creation instead of resetting
  // to 0 and handing back the full group quota.
  const canCreate = u.ok && remaining > 0;
  return {
    ok: true as const,
    state: "price_pending" as const,
    tiers: (Object.keys(quotas) as TierName[]).map((tier) => ({
      tier,
      // Label derives from the configured quota: basic is
      // single-chat only while its quota stays 0; an admin
      // retune above zero must not keep lying 「单聊」.
      label_zh:
        tier === "basic" && quotas[tier] === 0
          ? "普通 · 单聊"
          : `${TIER_NAMES_ZH[tier]} · ${quotas[tier]}个群`,
      group_quota: quotas[tier],
      price: null,
      purchasable: false,
    })),
    // Source/version exposed like the storage face so the
    // frontend can tell admin-retuned numbers from defaults
    // and pin the version (数值不写死, 改数值不发版).
    config_source: grants.config_source ?? (grants.config ? "stored" : "default"),
    config_version: Number.isSafeInteger(grants.config?.version) &&
      (grants.config?.version as number) >= 0
      ? grants.config!.version : 0,
    current_tier: currentTier,
    quota,
    groups_used: groupsUsed,
    remaining,
    can_create: canCreate,
    ...(canCreate
      ? {}
      : { reason: !u.ok ? "quota_used_invalid"
          : quota === 0 ? "group_quota_none" : "group_quota_full" }),
    price: null,
    purchasable: false,
  };
}
