// Data-source quota gate by tier (掌舵人 2026-12-23: 入门选1源/
// 中级自带源/高级全数据源, 数值可设置改数不发版). The quota
// faces only ever displayed data_source_quota (0/1/null/null)
// and data_source_tier only described own-vs-platform — no
// select action enforced either, so any entitled user could
// select past the tier count or take platform data below the
// tier that pays for it. This core is the enforcement
// decision: tier from entitlements (iot+data = advanced,
// iot+storage = medium, iot = entry, else free; admin =
// advanced superset), quota from the admin-persisted tier
// config (no config = defaults free0/entry1/medium+advanced
// null=unlimited), already-selected count supplied by the
// caller from the ledger. Kind gate: entry selects platform
// sources up to quota (own-source is a medium feature),
// medium brings OWN sources only (keys stay in user layer,
// platform data refused), advanced gets all sources.
// Non-boolean grants and unknown kinds fail closed. price=null.
import { defaultTierConfig, type TierConfig } from "./membership-tier-config-core";

export function decideDataSourceSelect(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  source_kind?: unknown;
  sources_used?: unknown;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
}) {
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const iot = ent["iot_connect"] === true;
  const tier =
    input?.role === "admin" || (iot && ent["data_interface"] === true)
      ? "advanced"
      : iot && ent["storage_expanded"] === true
        ? "medium"
        : iot
          ? "entry"
          : "free";
  const quota = (input?.config ?? defaultTierConfig()).tiers[tier]
    .data_source_quota;
  const usedRaw = input?.sources_used;
  const sourcesUsed =
    typeof usedRaw === "number" && Number.isFinite(usedRaw) && usedRaw > 0
      ? Math.floor(usedRaw)
      : 0;
  const kind = input?.source_kind;
  const base = {
    tier, quota, sources_used: sourcesUsed,
    source_kind: kind === "own" || kind === "platform" ? kind : null,
    price: null as null,
  };
  if (kind !== "own" && kind !== "platform") {
    return { ...base, allowed: false as const, reason: "invalid_source_kind" as const, remaining_after: null };
  }
  if (quota !== null && quota <= 0) {
    return { ...base, allowed: false as const, reason: "source_quota_zero" as const, remaining_after: 0 };
  }
  if (kind === "own" && tier === "entry") {
    return { ...base, allowed: false as const, reason: "own_source_not_in_tier" as const, remaining_after: null };
  }
  if (kind === "platform" && tier === "medium") {
    return { ...base, allowed: false as const, reason: "platform_data_not_in_tier" as const, remaining_after: null };
  }
  if (quota !== null && sourcesUsed >= quota) {
    return { ...base, allowed: false as const, reason: "source_quota_exhausted" as const, remaining_after: 0 };
  }
  return {
    ...base,
    allowed: true as const,
    reason: null,
    remaining_after: quota === null ? null : quota - sourcesUsed - 1,
  };
}
