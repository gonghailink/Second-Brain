// Shared quota-gate input face (会员配额闸): the IoT /
// data-source / storage / group gates each read the admin-
// persisted tier config and a caller-supplied used count
// raw — a corrupt quota (NaN from a hand-edited row, a
// string, a partial config missing the tier row) either
// crashed the gate or waved the action through (every
// NaN comparison is false, so "used >= quota" never
// fired), and a corrupt used count (negative / NaN /
// string from a broken ledger sum) silently reset to 0,
// handing back the full quota. Producer shape only:
// quota is a safe non-negative integer (null = unlimited
// where the field allows it), used is a safe non-negative
// integer; anything else is invalid and the gate refuses
// named, never defaults, never resets. price=null.
//
// Own-face (2026-12-28): the gate inputs themselves were
// still bare-read — a prototype-inherited role:"admin" or
// inherited iot/data entitlements impersonated a paid tier
// nobody granted, inherited config tiers/rows/fields
// impersonated the admin-persisted retune, ghost keys
// (sellable/price) were silently swallowed, and flipping
// getters let the tier check judge one input while the
// quota/used reads judged another. Declared fields now
// snapshot own-enumerable exactly once; inherited/hidden
// declared fields read absent, ghost/hidden/symbol keys
// on a gate input refuse named, throwing getters refuse.
export type QuotaGateTier = "free" | "entry" | "medium" | "advanced";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Own-enumerable snapshot of the declared keys, read once.
 * null/undefined input reads as an empty snapshot (the
 * gates' historical absent-input shape); a non-record,
 * array, ghost/hidden/symbol key, or throwing getter
 * returns null (corrupt, fail closed). Inherited declared
 * fields read absent — they never impersonate a grant.
 * Undeclared own keys are only rejected when `exact`:
 * superset records (tier config, entitlement switch maps)
 * snapshot just the declared fields and never read the rest.
 */
export function snapshotQuotaInput(
  input: unknown,
  keys: readonly string[],
  exact = true,
): Record<string, unknown> | null {
  try {
    if (input === undefined || input === null)
      return Object.create(null);
    if (!isRecord(input)) return null;
    if (exact) {
      for (const k of Reflect.ownKeys(input)) {
        if (typeof k !== "string" || !keys.includes(k)) return null;
        const d = Object.getOwnPropertyDescriptor(input, k);
        if (!d || !d.enumerable) return null;
      }
    }
    const out: Record<string, unknown> = Object.create(null);
    for (const k of keys) {
      const d = Object.getOwnPropertyDescriptor(input, k);
      if (d && d.enumerable) out[k] = input[k];
    }
    return out;
  } catch {
    return null; // throwing getter: corrupt, fail closed
  }
}

/** Tier from entitlements; null = corrupt input shape. */
export function quotaGateTier(input: unknown): QuotaGateTier | null {
  // Superset read: gates pass their whole input here, so
  // only role/entitlements snapshot (own-enumerable, once);
  // the gate itself exact-snapshots its declared keys.
  const snap = snapshotQuotaInput(input, ["role", "entitlements"], false);
  if (!snap) return null;
  const ent = snap.entitlements;
  if (ent !== undefined && ent !== null && !isRecord(ent)) return null;
  const e = isRecord(ent)
    ? snapshotQuotaInput(ent,
        ["iot_connect", "data_interface", "storage_expanded"], false)
    : Object.create(null);
  if (!e) return null;
  const iot = e["iot_connect"] === true;
  if (snap.role === "admin" ||
      (iot && e["data_interface"] === true)) return "advanced";
  if (iot && e["storage_expanded"] === true) return "medium";
  return iot ? "entry" : "free";
}

/**
 * Quota for one tier/field: no config = caller fallback
 * (defaults); a present config must carry a producer-shape
 * value or the result is invalid (ok:false), never a
 * silent fallback that would re-grant default quota over
 * an admin's stored retune. Config/tiers/row/field each
 * read own-enumerable once — an inherited tier row or
 * quota field never impersonates the admin's retune.
 */
export function quotaFromConfig(
  config: unknown,
  tier: QuotaGateTier,
  field: string,
  fallback: number | null,
  allowNull: boolean,
): { ok: true; quota: number | null } | { ok: false; quota: 0 } {
  if (config === undefined || config === null)
    return { ok: true, quota: fallback };
  const cfg = snapshotQuotaInput(config, ["tiers"], false);
  const tiers = cfg && isRecord(cfg.tiers)
    ? snapshotQuotaInput(cfg.tiers, [tier], false) : null;
  const row = tiers && isRecord(tiers[tier])
    ? snapshotQuotaInput(tiers[tier], [field], false) : null;
  if (!row) return { ok: false, quota: 0 };
  const v = row[field];
  if (v === null && allowNull) return { ok: true, quota: null };
  if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0)
    return { ok: true, quota: v };
  return { ok: false, quota: 0 };
}

/** Used count: absent = 0, producer shape or invalid. */
export function quotaUsedCount(
  v: unknown,
): { ok: true; used: number } | { ok: false; used: 0 } {
  try {
    if (v === undefined) return { ok: true, used: 0 };
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0)
      return { ok: true, used: v };
    return { ok: false, used: 0 };
  } catch {
    return { ok: false, used: 0 };
  }
}
