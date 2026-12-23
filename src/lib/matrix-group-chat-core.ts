// Matrix-social group chat tiers (掌舵人 2026-12-23: 矩阵社交
// 群聊属付费, 不然只能单聊; 中等万物互联用户能开群聊但
// 有限制(建1个群), 高级矩阵群聊多AI开会(10个群, 显示
// 大方). Basic: single chat
// only. Medium (iot_connect): limited small groups, no multi-AI
// matrix, no matrix dev/use. Advanced (iot+data, or the paid
// matrix_social switch, or admin superset): matrix group chat.
// Group counts unified 0/1/10 (掌舵人 2026-12-23: 中等给建一个群,
// 高级10个群显示大方) via GROUP_QUOTAS single source, same as
// group_quota face. price=null, purchasable=false.
import { groupQuotasFromConfig } from "./group-quota-core";
import type { TierConfig } from "./membership-tier-config-core";

export const MATRIX_GROUP_FEATURE = "matrix_social";

// max_groups derives from the admin-persisted tier config
// (数值配置储存消费, 改群数不发版); no config = defaults.
function tiersFromConfig(config?: TierConfig | null) {
  const quotas = groupQuotasFromConfig(config);
  return [
    { tier: "basic", label_zh: "普通", level: "none", max_groups: quotas.basic, max_members: 0, multi_ai: false },
    { tier: "medium", label_zh: "中等", level: "limited", max_groups: quotas.medium, max_members: 10, multi_ai: false },
    { tier: "advanced", label_zh: "高级", level: "matrix", max_groups: quotas.advanced, max_members: 200, multi_ai: true },
  ] as const;
}

export function planMatrixGroupChat(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
}) {
  const TIERS = tiersFromConfig(input?.config);
  const isAdmin = input?.role === "admin";
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const advanced =
    isAdmin ||
    ent[MATRIX_GROUP_FEATURE] === true ||
    (ent["iot_connect"] === true && ent["data_interface"] === true);
  const medium = !advanced && ent["iot_connect"] === true;
  const current = advanced ? TIERS[2] : medium ? TIERS[1] : TIERS[0];
  const groupAllowed = current.level !== "none";
  return {
    ok: true as const,
    state: "price_pending" as const,
    current_tier: current.tier,
    tiers: TIERS.map((t) => ({ ...t, price: null, purchasable: false })),
    single: {
      feature: "matrix_single_chat",
      label_zh: "单聊",
      allowed: true,
      tier: "basic_free",
      price: null,
      purchasable: false,
    },
    group: {
      feature: MATRIX_GROUP_FEATURE,
      label_zh: current.level === "matrix" ? "矩阵社交群聊" : "群聊",
      allowed: groupAllowed,
      level: current.level,
      max_groups: current.max_groups,
      max_members: current.max_members,
      multi_ai: current.multi_ai,
      tier: isAdmin ? "admin_superset" : current.tier,
      ...(groupAllowed ? {} : { reason: "matrix_group_paid_off" }),
      price: null,
      purchasable: false,
    },
    matrix_dev_use: {
      label_zh: "矩阵开发和使用",
      allowed: current.level === "matrix",
      ...(current.level === "matrix" ? {} : { reason: "matrix_group_paid_off" }),
      price: null,
      purchasable: false,
    },
    price: null,
    purchasable: false,
  };
}
