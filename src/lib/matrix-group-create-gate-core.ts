// Matrix group-create gate by tier (掌舵人 2026-12-23: 群聊属
// 付费, 免费只能单聊; 中级建1个群, 高级10个群). The plan
// faces (matrix-group-chat-core / group-quota-core) only ever
// displayed the quota — create_group itself checked just the
// matrix_social switch, so a medium user entitled to 1 group
// was refused outright and an advanced user could create past
// 10 without limit. This core is the enforcement decision:
// tier from entitlements (same derivation as the faces:
// matrix_social or iot+data = advanced, iot = medium, else
// basic/free), quota from the admin-persisted tier config
// (数值可设置, 改群数不发版; no config = defaults 0/1/10),
// already-created count supplied by the caller from the
// ledger. Non-boolean grants fail closed. price=null.
import { groupQuotasFromConfig } from "./group-quota-core";
import type { TierConfig } from "./membership-tier-config-core";

export function decideMatrixGroupCreate(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  groups_used?: unknown;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
}) {
  const quotas = groupQuotasFromConfig(input?.config);
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const advanced =
    input?.role === "admin" ||
    ent["matrix_social"] === true ||
    (ent["iot_connect"] === true && ent["data_interface"] === true);
  const medium = !advanced && ent["iot_connect"] === true;
  const tier = advanced ? "advanced" : medium ? "medium" : "basic";
  const quota = quotas[tier];
  const usedRaw = input?.groups_used;
  const groupsUsed =
    typeof usedRaw === "number" && Number.isFinite(usedRaw) && usedRaw > 0
      ? Math.floor(usedRaw)
      : 0;
  const base = { tier, quota, groups_used: groupsUsed, price: null as null };
  if (quota <= 0) {
    return { ...base, allowed: false as const, reason: "group_quota_zero" as const, remaining_after: 0 };
  }
  if (groupsUsed >= quota) {
    return { ...base, allowed: false as const, reason: "group_quota_exhausted" as const, remaining_after: 0 };
  }
  return {
    ...base,
    allowed: true as const,
    reason: null,
    remaining_after: quota - groupsUsed - 1,
  };
}
