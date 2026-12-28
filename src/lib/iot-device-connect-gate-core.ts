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
import {
  quotaFromConfig, quotaGateTier, quotaUsedCount,
  snapshotQuotaInput,
} from "./quota-gate-input-core";
import type { TierConfig } from "./membership-tier-config-core";

export function decideIotDeviceConnect(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  devices_used?: unknown;
  /** Admin-persisted tier config; undefined = defaults. */
  config?: TierConfig | null;
}) {
  const snap = snapshotQuotaInput(input,
    ["role", "entitlements", "devices_used", "config"]);
  const tier = snap ? quotaGateTier(snap) : null;
  const q = tier === null
    ? { ok: false as const, quota: 0 as const }
    : quotaFromConfig(snap!.config, tier, "iot_device_quota",
        Q[tier].iot_device_quota, false);
  const quota = q.quota ?? 0;
  const u = quotaUsedCount(snap?.devices_used);
  const devicesUsed = u.used;
  const base = { tier: tier ?? "free", quota,
    devices_used: devicesUsed, price: null as null };
  if (tier === null || !q.ok) {
    return { ...base, allowed: false as const,
      reason: "quota_config_invalid" as const, remaining_after: 0 };
  }
  if (!u.ok) {
    return { ...base, allowed: false as const,
      reason: "quota_used_invalid" as const, remaining_after: 0 };
  }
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
