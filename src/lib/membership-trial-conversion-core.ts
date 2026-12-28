// Trial-to-paid conversion enforcement (试用转付费执法):
// a member inside the 7-day advanced trial already holds the
// advanced switches (source advanced_trial), so place_order
// read them as already_owned and refused the very order that
// converts them, and payment_event had no tier fulfilment at
// all. This core is the single verdict for converting: paid
// grant supersedes trial rows exactly once per feature (never
// a second trial, never stacked duplicate grants), features
// already paid-held past the new expiry are skipped, and the
// paid expiry never shrinks below the trial expiry or a live
// paid expiry (renewal extends from the live expiry).
// price=null, sellable=0: price gate stays in the caller.
//
// Own-face: the verdict input is read as an own-enumerable
// snapshot, each declared field exactly once. A prototype-
// inherited tier/configuredMonthlyCents pair used to
// impersonate a priced conversion nobody declared, ghost
// keys (sellable/price) were silently swallowed, a null
// input or throwing getter crashed the money gate, and a
// flipping cents/now/expires_at getter could pass the gate
// against one value and grant against another (the existing
// rows were read twice — extension base, then skip check).
// Trial/existing payload rows keep the stored-face rule:
// only own-enumerable action/source/expires_at (trial:
// expires_at/granted_features) are read, once; inherited
// fields are absent, a throwing getter makes that row
// unverifiable — it neither extends, skips, nor floors —
// and the paid conversion itself still proceeds.
import { advancedTrialDays } from "./membership-trial-core";

export const TIER_FEATURES: Record<string, readonly string[]> = {
  entry: ["iot_connect"],
  medium: ["iot_connect", "storage_expanded"],
  advanced: ["iot_connect", "storage_expanded", "data_interface"],
};

export type ExistingGrant = {
  source?: unknown;
  action?: unknown;
  expires_at?: unknown;
} | null;

function addMonths(ms: number, months: number): number {
  const d = new Date(ms);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.getTime();
}

// Stored-face bounds (存量面): trial/existing rows are read
// back from payloads a polluted row (old writer, hand-edited
// DB) can forge. The trial producer grants now+trial-days, so
// an active trial expiry beyond that window (+60s skew) is
// unverifiable, never a floor — Infinity/far-future used to
// become the paid expiry itself (permanent grant). A paid
// grant's producer term is ≤12 months and renewals stack, so
// a live paid expiry is honoured up to a generous 10 years;
// beyond that it is unverifiable and neither extends nor
// skips. Cents share the finance face cap.
const MAX_MONTHLY_CENTS = 100_000_000_00;
const MAX_PAID_HORIZON_MS = 3660 * 86400000;

const DECLARED = new Set([
  "tier", "configuredMonthlyCents", "termMonths", "nowMs",
  "trial", "existing",
]);

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key, a null or
 * array input, or a throwing getter. Inherited fields are
 * absent, never impersonating a declared conversion. */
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

/** Own-enumerable fields of a stored payload row, read once.
 * Inherited fields are absent; a throwing getter or a
 * non-object row reads unverifiable (null). Extra producer
 * fields are never read. */
function snapshotRow(
  row: unknown,
  fields: readonly string[],
): Record<string, unknown> | null {
  if (!row || typeof row !== "object" || Array.isArray(row))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const field of fields) {
      const desc = Object.getOwnPropertyDescriptor(row, field);
      if (!desc || !desc.enumerable) continue;
      out[field] = (row as Record<string, unknown>)[field];
    }
  } catch {
    return null;
  }
  return out;
}

function storedEntry(
  existing: unknown,
  feature: string,
): { source?: unknown; action?: unknown; expires_at?: unknown } | null {
  if (!existing || typeof existing !== "object" ||
      Array.isArray(existing)) return null;
  try {
    const desc = Object.getOwnPropertyDescriptor(existing, feature);
    if (!desc || !desc.enumerable) return null;
    return snapshotRow(
      (existing as Record<string, unknown>)[feature],
      ["action", "source", "expires_at"],
    );
  } catch {
    return null;
  }
}

export function planTrialConversion(rawInput: {
  tier: unknown;
  configuredMonthlyCents: unknown;
  termMonths?: unknown;
  nowMs: number;
  trial?: { expires_at?: unknown; granted_features?: unknown } | null;
  existing?: Record<string, ExistingGrant>;
}) {
  const input = snapshotInput(rawInput);
  if (!input) return { ok: false as const, reason: "input_unreadable" };
  const tier = typeof input.tier === "string" ? input.tier : "";
  // Own keys only: "constructor"/"toString" used to pass the
  // truthiness gate and crash the feature iteration.
  const features = Object.hasOwn(TIER_FEATURES, tier)
    ? TIER_FEATURES[tier]
    : undefined;
  if (!features) return { ok: false as const, reason: "unknown_tier" };
  const cents = input.configuredMonthlyCents;
  if (cents === null || cents === undefined)
    return { ok: false as const, reason: "price_pending_no_grant" };
  if (typeof cents !== "number" || !Number.isSafeInteger(cents) ||
      cents < 0 || cents > MAX_MONTHLY_CENTS)
    return { ok: false as const, reason: "invalid_price" };
  const term = input.termMonths === undefined ? 1 : input.termMonths;
  if (typeof term !== "number" || !Number.isInteger(term) || term < 1 || term > 12)
    return { ok: false as const, reason: "invalid_term" };
  const now = input.nowMs;
  if (typeof now !== "number" || !Number.isFinite(now) || now <= 0)
    return { ok: false as const, reason: "clock_invalid" };
  const trial = snapshotRow(input.trial, ["expires_at", "granted_features"]);
  const trialRaw =
    typeof trial?.expires_at === "number" ? trial.expires_at : null;
  const trialWindowMs = advancedTrialDays() * 86400000 + 60000;
  const trialExpires =
    trialRaw !== null && Number.isFinite(trialRaw) &&
      trialRaw <= now + trialWindowMs
      ? trialRaw
      : null;
  const trialActive = trialExpires !== null && trialExpires > now;
  const grantedRaw = trial?.granted_features;
  const trialFeatures = new Set<string>();
  try {
    if (Array.isArray(grantedRaw) && grantedRaw.length <= 64) {
      for (let i = 0; i < grantedRaw.length; i++) {
        const f: unknown = grantedRaw[i];
        if (typeof f === "string" && f.length <= 128)
          trialFeatures.add(f);
      }
    }
  } catch {
    trialFeatures.clear();
  }
  // Existing rows snapshot once: the extension-base pass and
  // the skip pass judge the same values, never two reads of
  // a flipping getter.
  const entries = new Map(
    features.map((f) => [f, storedEntry(input.existing, f)] as const),
  );
  // Renewal extends a live PAID expiry; a trial expiry is a
  // floor (no shrink), never the extension base — converting
  // must not gift trial days on top of the paid term twice.
  let paidBase = now;
  for (const f of features) {
    const e = entries.get(f);
    if (e?.action === "grant" && e.source !== "advanced_trial" &&
        typeof e.expires_at === "number" &&
        Number.isFinite(e.expires_at) &&
        e.expires_at <= now + MAX_PAID_HORIZON_MS &&
        e.expires_at > paidBase)
      paidBase = e.expires_at;
  }
  const expires_at = Math.max(
    addMonths(paidBase, term),
    trialActive ? trialExpires : 0,
  );
  if (!Number.isFinite(expires_at) || expires_at <= now)
    return { ok: false as const, reason: "clock_invalid" };
  const grants: { feature: string; supersedes_trial: boolean }[] = [];
  const skipped_paid_held: string[] = [];
  for (const f of features) {
    const e = entries.get(f);
    const live = e?.action === "grant" &&
      (e.expires_at === null || e.expires_at === undefined ||
        (typeof e.expires_at === "number" &&
          Number.isFinite(e.expires_at) &&
          e.expires_at <= now + MAX_PAID_HORIZON_MS &&
          e.expires_at >= expires_at));
    if (live && e?.source !== "advanced_trial") {
      skipped_paid_held.push(f);
      continue;
    }
    grants.push({
      feature: f,
      supersedes_trial: trialActive &&
        (trialFeatures.has(f) || e?.source === "advanced_trial"),
    });
  }
  return {
    ok: true as const,
    tier,
    term_months: term,
    configured_monthly_cents: cents,
    expires_at,
    converted_from_trial: trialActive && grants.some((g) => g.supersedes_trial),
    trial_expires_at: trialActive ? trialExpires : null,
    grants,
    skipped_paid_held,
    price: null,
  };
}
