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
//
// Own-face: input, the cancel record and the tier config are
// read as own-enumerable snapshots, each declared field
// exactly once. A prototype-inherited cancel record used to
// impersonate a cancellation nobody wrote and restore a paid
// tier, an inherited role/config quota impersonated admin
// state, ghost keys (sellable/price) were silently swallowed,
// a throwing getter crashed the decision, a flipping
// now/tier getter could pass one check and restore against
// another, and a polluted 9e15 quota passed as released
// space. Inherited fields never enter the snapshot;
// undeclared, non-enumerable or symbol input keys, an array
// input/cancel, or a throwing getter fail closed named.
// Producer cancel payloads carry extra own keys
// (tier_after/data_deleted/price) — only the declared fields
// are read, extras are never echoed.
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

const DECLARED = new Set([
  "role", "cancel", "allowedFeatures", "config", "now",
]);
const ABSENT = Symbol("absent");
const THREW = Symbol("threw");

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

/** One own-enumerable field, read once. Inherited or
 * non-enumerable reads absent; a throwing getter reads THREW. */
function readOwn(obj: object, key: string): unknown {
  try {
    const desc = Object.getOwnPropertyDescriptor(obj, key);
    if (!desc || !desc.enumerable) return ABSENT;
    return (obj as Record<string, unknown>)[key];
  } catch {
    return THREW;
  }
}

/** Dense own-index array snapshot, each element read once;
 * null on a non-array, over-cap length, ghost own keys or a
 * throwing element getter. Holes read absent and are skipped. */
function snapshotArray(value: unknown, cap: number): unknown[] | null {
  if (!Array.isArray(value)) return null;
  try {
    const len = value.length;
    if (!Number.isSafeInteger(len) || len < 0 || len > cap) return null;
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= len) return null;
    }
    const out: unknown[] = [];
    for (let i = 0; i < len; i++) {
      const v = readOwn(value, String(i));
      if (v === THREW) return null;
      if (v !== ABSENT) out.push(v);
    }
    return out;
  } catch {
    return null;
  }
}

const invalid = () => ({
  ok: false as const, reason: "cancel_record_invalid" as const,
  data_deleted: false, price: null, sellable: 0 as const, purchasable: false,
});

export function decideMembershipRestore(rawInput: {
  role?: unknown;
  cancel?: Record<string, unknown> | null;
  allowedFeatures?: readonly string[];
  config?: TierConfig | null;
  now?: unknown;
}) {
  const input = snapshotInput(rawInput);
  if (!input) return invalid();
  if (input.role === "admin") {
    return { ok: false as const, reason: "admin_no_membership_to_restore" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  const cancel = input.cancel;
  if (!cancel || typeof cancel !== "object") {
    return { ok: false as const, reason: "no_cancel_to_restore" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  if (Array.isArray(cancel)) return invalid();
  const tierRaw = readOwn(cancel, "tier_before");
  const untilRaw = readOwn(cancel, "recoverable_until");
  const revokedRaw = readOwn(cancel, "revoked_features");
  if (tierRaw === THREW || untilRaw === THREW || revokedRaw === THREW)
    return invalid();
  const tier = typeof tierRaw === "string" ? tierRaw : "";
  const now = typeof input.now === "number" && Number.isFinite(input.now)
    ? input.now
    : Date.now();
  const until = strictIsoMs(untilRaw === ABSENT ? null : untilRaw);
  const allowedList = input.allowedFeatures === undefined
    ? []
    : snapshotArray(input.allowedFeatures, 256);
  if (!allowedList) return invalid();
  const allowed = new Set(
    allowedList.filter((f): f is string => typeof f === "string"),
  );
  // Producer revokes at most the advanced feature set; an
  // unbounded stored array is not producer shape.
  const revoked = revokedRaw === ABSENT
    ? null
    : snapshotArray(revokedRaw, 64);
  const restored = revoked
    ? [...new Set(revoked.filter(
        (f): f is string => typeof f === "string" && allowed.has(f),
      ))]
    : [];
  if (!PAID_TIERS.has(tier) || until === null ||
      until - now > 30 * DAY + 60_000 ||
      !restored.includes("iot_connect")) {
    return { ok: false as const, reason: "cancel_record_invalid" as const, data_deleted: false, price: null, sellable: 0 as const, purchasable: false };
  }
  // Same boundary as the deletion lifecycle: at delete_after
  // the record is eligible_for_deletion, no longer recoverable.
  if (now >= until) {
    return {
      ok: false as const, reason: "recovery_window_expired" as const,
      recoverable_until: until, data_deleted: false, price: null, sellable: 0 as const, purchasable: false,
    };
  }
  const paidTier = tier as "entry" | "medium" | "advanced";
  // Config quotas are own-enumerable reads, once each: an
  // inherited tiers/row/quota is absent, never an admin
  // setting, and a present-but-unverifiable config fails
  // closed instead of falling back to defaults. The 1TiB
  // sanity bound matches the user-repo provision face
  // (defaults top out at 10GiB); a polluted 9e15 quota is
  // not released space.
  const QUOTA_CAP = 1024 ** 4;
  const configQuota = (row: string): unknown => {
    const config = input.config;
    if (!config || typeof config !== "object" || Array.isArray(config))
      return THREW;
    const tiers = readOwn(config, "tiers");
    if (!tiers || typeof tiers !== "object" || Array.isArray(tiers))
      return THREW;
    const tierRow = readOwn(tiers, row);
    if (!tierRow || typeof tierRow !== "object" || Array.isArray(tierRow))
      return THREW;
    return readOwn(tierRow, "storage_quota_bytes");
  };
  const quotaAfter = input.config
    ? configQuota(paidTier)
    : Q[paidTier].storage_quota_bytes;
  const quotaBefore = input.config
    ? configQuota("free")
    : Q.free.storage_quota_bytes;
  if (!Number.isSafeInteger(quotaAfter) || (quotaAfter as number) < 0 ||
      (quotaAfter as number) > QUOTA_CAP ||
      !Number.isSafeInteger(quotaBefore) || (quotaBefore as number) < 0 ||
      (quotaBefore as number) > QUOTA_CAP) {
    return invalid();
  }
  const quotaAfterBytes = quotaAfter as number;
  const quotaBeforeBytes = quotaBefore as number;
  return {
    ok: true as const,
    tier_before: "free" as const,
    tier_after: paidTier,
    restored_features: restored,
    quota_before_bytes: quotaBeforeBytes,
    quota_after_bytes: quotaAfterBytes,
    // Space handed back: the paid expansion above free quota.
    restored_bytes: Math.max(0, quotaAfterBytes - quotaBeforeBytes),
    recoverable_until: until,
    data_deleted: false,
    real_deletion_performed: false,
    audit_required: true,
    price: null, sellable: 0 as const, purchasable: false,
  };
}
