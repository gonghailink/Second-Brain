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

// Derived from the four-tier single truth (basic = free tier).
export const GROUP_QUOTAS: Record<TierName, number> = {
  basic: Q.free.group_quota,
  medium: Q.medium.group_quota,
  advanced: Q.advanced.group_quota,
};

const TIER_LABELS: Record<TierName, string> = {
  basic: "普通 · 单聊",
  medium: "中等 · 1个群",
  advanced: "高级 · 10个群",
};

export function planGroupQuota(grants: {
  iot_connect?: unknown;
  data_interface?: unknown;
  admin?: unknown;
  groups_used?: unknown;
} = {}) {
  const currentTier = resolveTier({
    iot_connect: grants.iot_connect === true,
    data_interface: grants.data_interface === true,
    admin: grants.admin === true,
  });
  const quota = GROUP_QUOTAS[currentTier];
  const usedRaw = grants.groups_used;
  const groupsUsed =
    typeof usedRaw === "number" && Number.isFinite(usedRaw) && usedRaw > 0
      ? Math.floor(usedRaw)
      : 0;
  const remaining = Math.max(0, quota - groupsUsed);
  const canCreate = remaining > 0;
  return {
    ok: true as const,
    state: "price_pending" as const,
    tiers: (Object.keys(GROUP_QUOTAS) as TierName[]).map((tier) => ({
      tier,
      label_zh: TIER_LABELS[tier],
      group_quota: GROUP_QUOTAS[tier],
      price: null,
      purchasable: false,
    })),
    current_tier: currentTier,
    quota,
    groups_used: groupsUsed,
    remaining,
    can_create: canCreate,
    ...(canCreate
      ? {}
      : { reason: quota === 0 ? "group_quota_none" : "group_quota_full" }),
    price: null,
    purchasable: false,
  };
}
