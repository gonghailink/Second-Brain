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
export type QuotaGateTier = "free" | "entry" | "medium" | "advanced";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Tier from entitlements; null = corrupt input shape. */
export function quotaGateTier(input: unknown): QuotaGateTier | null {
  try {
    if (input === undefined || input === null) return "free";
    if (!isRecord(input)) return null;
    const ent = input.entitlements;
    if (ent !== undefined && ent !== null && !isRecord(ent)) return null;
    const e = isRecord(ent) ? ent : {};
    const iot = e["iot_connect"] === true;
    if (input.role === "admin" ||
        (iot && e["data_interface"] === true)) return "advanced";
    if (iot && e["storage_expanded"] === true) return "medium";
    return iot ? "entry" : "free";
  } catch {
    return null; // throwing getter: corrupt, fail closed
  }
}

/**
 * Quota for one tier/field: no config = caller fallback
 * (defaults); a present config must carry a producer-shape
 * value or the result is invalid (ok:false), never a
 * silent fallback that would re-grant default quota over
 * an admin's stored retune.
 */
export function quotaFromConfig(
  config: unknown,
  tier: QuotaGateTier,
  field: string,
  fallback: number | null,
  allowNull: boolean,
): { ok: true; quota: number | null } | { ok: false; quota: 0 } {
  try {
    if (config === undefined || config === null)
      return { ok: true, quota: fallback };
    if (!isRecord(config) || !isRecord(config.tiers))
      return { ok: false, quota: 0 };
    const row = config.tiers[tier];
    if (!isRecord(row)) return { ok: false, quota: 0 };
    const v = row[field];
    if (v === null && allowNull) return { ok: true, quota: null };
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0)
      return { ok: true, quota: v };
    return { ok: false, quota: 0 };
  } catch {
    return { ok: false, quota: 0 };
  }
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
