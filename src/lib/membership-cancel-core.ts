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
//
// Own-face: the input is read as an own-enumerable snapshot,
// each declared field exactly once. Prototype-inherited
// entitlements used to impersonate a paid tier nobody granted
// (the batch10 caller then revoked switches and audited a
// cancel for a free user), an inherited role/config quota
// impersonated admin state, ghost keys (sellable/price) were
// silently swallowed, and a throwing getter crashed the face.
// Inherited fields never enter the snapshot; undeclared,
// non-enumerable or symbol keys refuse named.
import { PACKAGE_FOUR_TIER_QUOTAS as Q } from "./package-four-tier-core";
import type { TierConfig } from "./membership-tier-config-core";
import { planDeletionLifecycle } from "./deletion-lifecycle-core";
import { REPO_QUOTA_MAX_BYTES } from "./user-repo-provision-core";

const DECLARED = new Set([
  "role", "entitlements", "config", "requestedAt", "now",
]);

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key or a throwing
 * getter. Inherited fields are absent, never impersonating. */
function snapshotInput(
  input: unknown,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !DECLARED.has(key)) return null;
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

/** Read one field only if it is an own enumerable property;
 * inherited or non-enumerable reads as absent. Throws only
 * via a throwing getter, for the caller to name. */
function ownField(obj: object, key: string): unknown {
  const desc = Object.getOwnPropertyDescriptor(obj, key);
  if (!desc) return undefined;
  if (!desc.enumerable) {
    // A non-enumerable data field never counts, but a
    // throwing accessor still marks a corrupt record —
    // surface it for the caller to name, never swallow.
    if (desc.get) desc.get.call(obj);
    return undefined;
  }
  return (obj as Record<string, unknown>)[key];
}

export function decideMembershipCancel(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
  config?: TierConfig | null;
  requestedAt?: unknown;
  now?: unknown;
}) {
  const snap = snapshotInput(input);
  if (!snap) {
    return { ok: false as const, reason: "cancel_input_invalid" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  if (snap.role === "admin") {
    return { ok: false as const, reason: "admin_no_membership_to_cancel" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  // Entitlements are a plain grant record: an array carrying
  // grant props, an inherited grant, or a throwing getter
  // must never count as a paid grant (revoking on forged
  // shape) or crash the face. Only the three tier grants are
  // read, each own-enumerable and exactly once; the record
  // legitimately carries other features, which are ignored.
  const rawEnt = snap.entitlements;
  const ent: object =
    rawEnt && typeof rawEnt === "object" && !Array.isArray(rawEnt)
      ? rawEnt
      : {};
  let iot: boolean, dataIface: boolean, storage: boolean;
  try {
    iot = ownField(ent, "iot_connect") === true;
    dataIface = ownField(ent, "data_interface") === true;
    storage = ownField(ent, "storage_expanded") === true;
  } catch {
    return { ok: false as const, reason: "entitlements_invalid" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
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
    return { ok: false as const, reason: "already_free" as const, tier_before: tier, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  // Quota figures land verbatim in the cancel audit event, so
  // a partial/corrupt config must fail closed here — never
  // crash on a missing tier row, never audit NaN/negative/
  // string quota, never silently zero-release on a paid quota
  // below free (monotonicity inversion = corrupt config).
  // Producer shape (tier-config validate): safe integer > 0,
  // and bounded by the same 1TiB sanity cap as repo
  // provisioning — the validator alone let a corrupt 9e15
  // quota into the audit as released space. Config tiers,
  // rows and the quota field itself must be own-enumerable:
  // an inherited row impersonates admin-persisted config.
  let quotaBefore: number, quotaAfter: number;
  if (snap.config === undefined || snap.config === null) {
    quotaBefore = Q[tier].storage_quota_bytes;
    quotaAfter = Q.free.storage_quota_bytes;
  } else {
    const quotaOf = (row: unknown): number | null => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return null;
      let v: unknown;
      try {
        v = ownField(row, "storage_quota_bytes");
      } catch {
        return null;
      }
      return Number.isSafeInteger(v) && (v as number) > 0 &&
          (v as number) <= REPO_QUOTA_MAX_BYTES
        ? (v as number) : null;
    };
    let before: number | null = null, after: number | null = null;
    try {
      const config = snap.config;
      if (config && typeof config === "object" && !Array.isArray(config)) {
        const tiers = ownField(config, "tiers");
        if (tiers && typeof tiers === "object" && !Array.isArray(tiers)) {
          before = quotaOf(ownField(tiers, tier));
          after = quotaOf(ownField(tiers, "free"));
        }
      }
    } catch {
      before = after = null;
    }
    if (before === null || after === null || before < after) {
      return { ok: false as const, reason: "tier_config_invalid" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
    }
    quotaBefore = before;
    quotaAfter = after;
  }
  const life = planDeletionLifecycle({
    trigger: "membership_cancel",
    requestedAt: snap.requestedAt,
    now: snap.now,
  });
  if (!life.ok) {
    return { ok: false as const, reason: life.reason, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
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
    price: null, sellable: 0 as const, purchasable: false,
  };
}
