// Advanced-tier 7-day trial (高级档试用, CMD053 八项细则):
// the trial existed only as a declaration
// (package-details advanced_trial_days=7) — no application
// entry, no grant, no expiry reclaim, no repeat prevention.
// This core is the single source for trial state; the package
// page renders it and trial_apply grants only the switches
// the user does not already hold (a paid medium grant is
// never shadowed by a trial row that would expire under it).
// Expiry reclaim rides the entitlement expires_at gate:
// past expiry the switches read entitlement_expired and the
// user falls back to the prior tier, data kept. One trial
// per account ever — used stays used after expiry.
// price=null, purchasable=false until payment opens.
import { planPackageDetails } from "./package-details-core";

export type TrialTier = "free" | "entry" | "medium" | "advanced";
export type TrialState =
  | "eligible" | "active" | "expired" | "used" | "already_advanced";

const TIERS: TrialTier[] = ["free", "entry", "medium", "advanced"];

export function advancedTrialDays(): number {
  const item = planPackageDetails().items.find(
    (i: any) => i.key === "trial_annual",
  ) as any;
  return item.advanced_trial_days;
}

export function planAdvancedTrial(input: {
  current_tier: unknown;
  trial_used?: unknown;
  trial_expires_at?: unknown;
  prior_tier?: unknown;
  now?: unknown;
}) {
  const days = advancedTrialDays();
  const current: TrialTier = TIERS.includes(input.current_tier as TrialTier)
    ? (input.current_tier as TrialTier)
    : "free";
  const used = input.trial_used === true;
  const prior: TrialTier = TIERS.includes(input.prior_tier as TrialTier)
    ? (input.prior_tier as TrialTier)
    : current === "advanced" ? "free" : current;
  // Stored expiry face: the sole producer grants now+days and
  // stores epoch ms, read back as canonical ISO. A polluted
  // row (old writer, hand-edited DB) with a far-future expiry
  // used to read "active" forever — advanced tier with no
  // reclaim — and lenient Date.parse forms echoed unbounded.
  // Only strict ISO within the grant window (+60s skew) can
  // be active; anything else is unverifiable: used, never
  // active, never eligible again, no raw echo.
  const ISO_RE =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
  const strictMs = (v: unknown): number =>
    typeof v === "string" && v.length <= 40 && ISO_RE.test(v)
      ? Date.parse(v)
      : NaN;
  const nowGiven = typeof input.now === "string" && input.now !== "";
  const nowMs = nowGiven ? strictMs(input.now) : Date.now();
  const expiresMs = strictMs(input.trial_expires_at);
  const windowMs = days * 86400000 + 60000;
  const expiryVerifiable =
    Number.isFinite(nowMs) && Number.isFinite(expiresMs) &&
    expiresMs <= nowMs + windowMs;
  const expiresAt = expiryVerifiable
    ? new Date(expiresMs).toISOString()
    : null;

  let state: TrialState;
  if (used && expiryVerifiable && expiresMs > nowMs)
    state = "active";
  else if (used && expiryVerifiable)
    state = "expired";
  else if (used) state = "used";
  else if (current === "advanced") state = "already_advanced";
  else state = "eligible";

  const eligible = state === "eligible";
  const effective_tier: TrialTier =
    state === "active" ? "advanced"
    : state === "expired" ? prior
    : current;
  const label_zh =
    state === "eligible" ? `免费试用高级档${days}天`
    : state === "active" ? `高级档试用中，到期自动回收`
    : state === "expired" ? "高级档试用已到期，已回收"
    : state === "used" ? "已试用过，每账号限一次"
    : "已是高级档，无需试用";
  return {
    state,
    eligible,
    trial_days: days,
    grant_tier: "advanced" as const,
    prior_tier: prior,
    reclaim_tier: prior,
    effective_tier,
    expires_at: state === "active" || state === "expired" ? expiresAt : null,
    label_zh,
    price: null,
    purchasable: false as const,
  };
}
