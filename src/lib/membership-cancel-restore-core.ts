// Membership cancel-restore enforcement （取消恢复执法）:
// cancel revokes the paid switches and promises 30 days
// recoverable, but nothing could actually restore — the
// promise had no action behind it. This core decides from
// the latest membership_cancelled audit record alone: inside
// the recoverable window the revoked switches (filtered to
// the known advanced set, iot_connect required — a paid
// tier without it is a corrupt record) come back and the
// storage quota returns from free to the cancelled tier
// (admin-persisted tier config, defaults 4MiB/300MiB/1GiB/
// 10GiB). Past the window the deletion lifecycle owns the
// record and restore refuses named; no cancel / admin /
// corrupt record fail closed. price=null, sellable=0.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";

const PAID_TIERS = new Set(["entry", "medium", "advanced"]);

export function decideMembershipRestore(input: {
  role?: unknown;
  cancel?: Record<string, unknown> | null;
  allowedFeatures?: readonly string[];
  config?: TierConfig | null;
  now?: unknown;
}) {
  if (input?.role === "admin") {
    return { ok: false as const, reason: "admin_no_membership_to_restore" as const, data_deleted: false, price: null };
  }
  const cancel = input?.cancel;
  if (!cancel || typeof cancel !== "object") {
    return { ok: false as const, reason: "no_cancel_to_restore" as const, data_deleted: false, price: null };
  }
  const tier = typeof cancel.tier_before === "string" ? cancel.tier_before : "";
  const until = typeof cancel.recoverable_until === "string"
    ? Date.parse(cancel.recoverable_until)
    : NaN;
  const allowed = new Set(input?.allowedFeatures ?? []);
  const revoked = Array.isArray(cancel.revoked_features)
    ? cancel.revoked_features
    : null;
  const restored = revoked
    ? [...new Set(revoked.filter(
        (f): f is string => typeof f === "string" && allowed.has(f),
      ))]
    : [];
  if (!PAID_TIERS.has(tier) || !Number.isFinite(until) ||
      !restored.includes("iot_connect")) {
    return { ok: false as const, reason: "cancel_record_invalid" as const, data_deleted: false, price: null };
  }
  const now = typeof input?.now === "number" && Number.isFinite(input.now)
    ? input.now
    : Date.now();
  // Same boundary as the deletion lifecycle: at delete_after
  // the record is eligible_for_deletion, no longer recoverable.
  if (now >= until) {
    return {
      ok: false as const, reason: "recovery_window_expired" as const,
      recoverable_until: until, data_deleted: false, price: null,
    };
  }
  const paidTier = tier as "entry" | "medium" | "advanced";
  const quotaAfter = input?.config
    ? input.config.tiers[paidTier].storage_quota_bytes
    : Q[paidTier].storage_quota_bytes;
  const quotaBefore = input?.config
    ? input.config.tiers.free.storage_quota_bytes
    : Q.free.storage_quota_bytes;
  return {
    ok: true as const,
    tier_before: "free" as const,
    tier_after: paidTier,
    restored_features: restored,
    quota_before_bytes: quotaBefore,
    quota_after_bytes: quotaAfter,
    // Space handed back: the paid expansion above free quota.
    restored_bytes: Math.max(0, quotaAfter - quotaBefore),
    recoverable_until: until,
    data_deleted: false,
    real_deletion_performed: false,
    audit_required: true,
    price: null,
  };
}
