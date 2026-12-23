// IoT device-connect gate by tier (掌舵人 2026-12-23: 入门2台/
// 中级5台/高级多台, 数值可设置改台数不发版). The quota faces
// only ever displayed iot_device_quota — no connect action
// enforced it, so any entitled user could connect past the
// tier count. This core is the enforcement decision: tier from
// entitlements (iot+data = advanced, iot+storage = medium,
// iot = entry, else free; admin = advanced superset), quota
// from the admin-persisted tier config (no config = defaults
// 0/2/5/100), already-connected count supplied by the caller
// from the ledger. Non-boolean grants fail closed. price=null.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";

export function decideIotDeviceConnect(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  devices_used?: unknown;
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
  const quota = input?.config
    ? input.config.tiers[tier].iot_device_quota
    : Q[tier].iot_device_quota;
  const usedRaw = input?.devices_used;
  const devicesUsed =
    typeof usedRaw === "number" && Number.isFinite(usedRaw) && usedRaw > 0
      ? Math.floor(usedRaw)
      : 0;
  const base = { tier, quota, devices_used: devicesUsed, price: null as null };
  if (quota <= 0) {
    return { ...base, allowed: false as const, reason: "device_quota_zero" as const, remaining_after: 0 };
  }
  if (devicesUsed >= quota) {
    return { ...base, allowed: false as const, reason: "device_quota_exhausted" as const, remaining_after: 0 };
  }
  return {
    ...base,
    allowed: true as const,
    reason: null,
    remaining_after: quota - devicesUsed - 1,
  };
}
