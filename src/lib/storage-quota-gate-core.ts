// Storage-quota write gate (掌舵人 2026-12-23 four tiers
// 4M/300M/1G/10G, 数值可设置改配额不发版; CMD053 数据配额
// 超额慢速). storage_quota_bytes only ever displayed on the
// package/numeric faces — no write action enforced it. This
// core is the enforcement decision, mirroring the IoT device
// gate: tier from entitlements (iot+data = advanced,
// iot+storage = medium, iot = entry, else free; admin =
// advanced superset), quota from admin-persisted tier config
// (no config = defaults 4MiB/300MiB/1GiB/10GiB), bytes used
// supplied by caller from the ledger. Over quota refuses
// named storage_quota_exceeded; landing at >=90% is allowed
// but named slowdown. Non-boolean grants fail closed.
// price=null.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";
import {
  quotaFromConfig, quotaGateTier, quotaUsedCount,
  snapshotQuotaInput,
} from "./quota-gate-input-core";

export function decideStorageWrite(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  bytes_used?: unknown;
  write_bytes?: unknown;
  config?: TierConfig | null;
}) {
  const snap = snapshotQuotaInput(input,
    ["role", "entitlements", "bytes_used", "write_bytes", "config"]);
  const tier = snap ? quotaGateTier(snap) : null;
  const q = tier === null
    ? { ok: false as const, quota: 0 as const }
    : quotaFromConfig(snap!.config, tier, "storage_quota_bytes",
        Q[tier].storage_quota_bytes, false);
  const quota = q.quota ?? 0;
  const u = quotaUsedCount(snap?.bytes_used);
  const bytesUsed = u.used;
  const base = {
    tier: tier ?? "free", quota_bytes: quota, bytes_used: bytesUsed,
    remaining_bytes: Math.max(0, quota - bytesUsed),
    price: null as null,
  };
  if (tier === null || !q.ok) {
    return { ...base, allowed: false as const, throttled: false,
      reason: "quota_config_invalid" as const };
  }
  if (!u.ok) {
    return { ...base, allowed: false as const, throttled: false,
      reason: "quota_used_invalid" as const };
  }
  const w = snap?.write_bytes;
  if (typeof w !== "number" || !Number.isSafeInteger(w) || w <= 0) {
    return { ...base, allowed: false as const, throttled: false, reason: "invalid_write_bytes" as const };
  }
  if (bytesUsed + w > quota) {
    return { ...base, allowed: false as const, throttled: false, reason: "storage_quota_exceeded" as const };
  }
  const after = bytesUsed + w;
  const throttled = after * 10 >= quota * 9;
  return {
    ...base,
    allowed: true as const,
    throttled,
    reason: throttled ? ("storage_quota_near_full_slowdown" as const) : null,
    bytes_used_after: after,
    remaining_after: quota - after,
  };
}
