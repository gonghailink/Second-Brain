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

export function planTrialConversion(input: {
  tier: unknown;
  configuredMonthlyCents: unknown;
  termMonths?: unknown;
  nowMs: number;
  trial?: { expires_at?: unknown; granted_features?: unknown } | null;
  existing?: Record<string, ExistingGrant>;
}) {
  const tier = typeof input.tier === "string" ? input.tier : "";
  const features = TIER_FEATURES[tier];
  if (!features) return { ok: false as const, reason: "unknown_tier" };
  const cents = input.configuredMonthlyCents;
  if (cents === null || cents === undefined)
    return { ok: false as const, reason: "price_pending_no_grant" };
  if (typeof cents !== "number" || !Number.isInteger(cents) || cents < 0)
    return { ok: false as const, reason: "invalid_price" };
  const term = input.termMonths === undefined ? 1 : input.termMonths;
  if (typeof term !== "number" || !Number.isInteger(term) || term < 1 || term > 12)
    return { ok: false as const, reason: "invalid_term" };
  const now = input.nowMs;
  const trialExpires =
    typeof input.trial?.expires_at === "number" ? input.trial.expires_at : null;
  const trialActive = trialExpires !== null && trialExpires > now;
  const trialFeatures = new Set(
    Array.isArray(input.trial?.granted_features)
      ? input.trial.granted_features.filter((f): f is string => typeof f === "string")
      : [],
  );
  // Renewal extends a live PAID expiry; a trial expiry is a
  // floor (no shrink), never the extension base — converting
  // must not gift trial days on top of the paid term twice.
  let paidBase = now;
  for (const f of features) {
    const e = input.existing?.[f];
    if (e?.action === "grant" && e.source !== "advanced_trial" &&
        typeof e.expires_at === "number" && e.expires_at > paidBase)
      paidBase = e.expires_at;
  }
  const expires_at = Math.max(
    addMonths(paidBase, term),
    trialActive ? trialExpires : 0,
  );
  const grants: { feature: string; supersedes_trial: boolean }[] = [];
  const skipped_paid_held: string[] = [];
  for (const f of features) {
    const e = input.existing?.[f];
    const live = e?.action === "grant" &&
      (e.expires_at === null || e.expires_at === undefined ||
        (typeof e.expires_at === "number" && e.expires_at >= expires_at));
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
