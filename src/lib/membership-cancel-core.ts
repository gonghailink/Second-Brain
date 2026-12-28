// Membership cancel enforcement （取消会员执法）: cancelling
// had no action at all — paid switches stayed granted, the
// expanded storage quota was never released, and the 30-day
// recoverable retention only existed as a deletion-lifecycle
// declaration. This core is the decision: tier from the same
// entitlement rule as the storage gate (iot+data = advanced,
// iot+storage = medium, iot = entry, else free), quota from
// admin-persisted tier config (defaults 4MiB/300MiB/1GiB/
// 10GiB), released space = paid quota minus free quota, and
// the retention clock is the deletion lifecycle's own
// membership_cancel trigger (30 days recoverable, then
// eligible for deletion with audit; nothing deleted here).
// Admin is superset with no membership to cancel; free tier
// named already_free; non-boolean grants never count.
// price=null, sellable=0.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";
import { planDeletionLifecycle } from "./deletion-lifecycle-core";

export function decideMembershipCancel(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  config?: TierConfig | null;
  requestedAt?: unknown;
  now?: unknown;
}) {
  if (input?.role === "admin") {
    return { ok: false as const, reason: "admin_no_membership_to_cancel" as const, data_deleted: false, price: null };
  }
  // Entitlements are a plain grant record: an array carrying
  // grant props, or a throwing getter, must never count as a
  // paid grant (revoking on forged shape) or crash the face.
  const rawEnt = input?.entitlements;
  const ent: Record<string, unknown> =
    rawEnt && typeof rawEnt === "object" && !Array.isArray(rawEnt)
      ? rawEnt
      : {};
  let iot: boolean, dataIface: boolean, storage: boolean;
  try {
    iot = ent["iot_connect"] === true;
    dataIface = ent["data_interface"] === true;
    storage = ent["storage_expanded"] === true;
  } catch {
    return { ok: false as const, reason: "entitlements_invalid" as const, data_deleted: false, price: null };
  }
  const tier =
    iot && dataIface
      ? "advanced"
      : iot && storage
        ? "medium"
        : iot
          ? "entry"
          : "free";
  if (tier === "free") {
    return { ok: false as const, reason: "already_free" as const, tier_before: tier, data_deleted: false, price: null };
  }
  // Quota figures land verbatim in the cancel audit event, so
  // a partial/corrupt config must fail closed here — never
  // crash on a missing tier row, never audit NaN/negative/
  // string quota, never silently zero-release on a paid quota
  // below free (monotonicity inversion = corrupt config).
  // Producer shape (tier-config validate): safe integer > 0.
  let quotaBefore: number, quotaAfter: number;
  if (input?.config === undefined || input?.config === null) {
    quotaBefore = Q[tier].storage_quota_bytes;
    quotaAfter = Q.free.storage_quota_bytes;
  } else {
    const quotaOf = (row: unknown): number | null => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return null;
      let v: unknown;
      try {
        v = (row as Record<string, unknown>)["storage_quota_bytes"];
      } catch {
        return null;
      }
      return Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null;
    };
    let before: number | null = null, after: number | null = null;
    try {
      const tiers = (input.config as { tiers?: unknown }).tiers;
      if (tiers && typeof tiers === "object" && !Array.isArray(tiers)) {
        before = quotaOf((tiers as Record<string, unknown>)[tier]);
        after = quotaOf((tiers as Record<string, unknown>)["free"]);
      }
    } catch {
      before = after = null;
    }
    if (before === null || after === null || before < after) {
      return { ok: false as const, reason: "tier_config_invalid" as const, data_deleted: false, price: null };
    }
    quotaBefore = before;
    quotaAfter = after;
  }
  const life = planDeletionLifecycle({
    trigger: "membership_cancel",
    requestedAt: input?.requestedAt,
    now: input?.now,
  });
  if (!life.ok) {
    return { ok: false as const, reason: life.reason, data_deleted: false, price: null };
  }
  return {
    ok: true as const,
    tier_before: tier,
    tier_after: "free" as const,
    quota_before_bytes: quotaBefore,
    quota_after_bytes: quotaAfter,
    // Space the cancel frees back to the pool: the paid
    // expansion above the free quota, never negative.
    released_bytes: Math.max(0, quotaBefore - quotaAfter),
    retention_days: life.retention_days,
    state: life.state,
    recoverable: life.recoverable,
    recoverable_until: life.delete_after,
    readonly: life.readonly,
    export_available: life.export_available,
    immediate_delete: false,
    data_deleted: false,
    real_deletion_performed: false,
    audit_required: true,
    price: null,
  };
}
