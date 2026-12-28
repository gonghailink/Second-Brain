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
const DAY = 86_400_000;
// Producer window: cancel stamps recoverable_until as
// toISOString() of cancel time + 30 days, so a live record's
// deadline is never more than 30 days (+60s clock skew) ahead
// of now. A stored row claiming further (polluted/hand-edited
// "9999-12-31") is not a longer promise — it is unverifiable
// and must not restore a paid tier forever. Lenient
// Date.parse forms ("Jan 1 9999", date-only) are likewise not
// producer shape. Same strict-ISO rule as the account ledger.
const strictIsoMs = (v: unknown): number | null => {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if (!m) return null;
  const [y, mo, da, h, mi, se] = m.slice(1, 7).map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (mo < 1 || mo > 12 || da < 1 || da > days || h > 23 || mi > 59 || se > 59)
    return null;
  if (y < 2000 || y > 2100) return null;
  if (m[8] !== "Z") {
    const oh = Number(m[8].slice(1, 3)), om = Number(m[8].slice(4, 6));
    if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) return null;
  }
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};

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
  const now = typeof input?.now === "number" && Number.isFinite(input.now)
    ? input.now
    : Date.now();
  const until = strictIsoMs(cancel.recoverable_until);
  const allowed = new Set(input?.allowedFeatures ?? []);
  // Producer revokes at most the advanced feature set; an
  // unbounded stored array is not producer shape.
  const revoked = Array.isArray(cancel.revoked_features) &&
      cancel.revoked_features.length <= 64
    ? cancel.revoked_features
    : null;
  const restored = revoked
    ? [...new Set(revoked.filter(
        (f): f is string => typeof f === "string" && allowed.has(f),
      ))]
    : [];
  if (!PAID_TIERS.has(tier) || until === null ||
      until - now > 30 * DAY + 60_000 ||
      !restored.includes("iot_connect")) {
    return { ok: false as const, reason: "cancel_record_invalid" as const, data_deleted: false, price: null };
  }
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
    ? input.config.tiers?.[paidTier]?.storage_quota_bytes
    : Q[paidTier].storage_quota_bytes;
  const quotaBefore = input?.config
    ? input.config.tiers?.free?.storage_quota_bytes
    : Q.free.storage_quota_bytes;
  if (!Number.isSafeInteger(quotaAfter) || (quotaAfter as number) < 0 ||
      !Number.isSafeInteger(quotaBefore) || (quotaBefore as number) < 0) {
    return { ok: false as const, reason: "cancel_record_invalid" as const, data_deleted: false, price: null };
  }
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
