// Upgrade proration enforcement (升级补差执法 2026-12-23):
// package details declared upgrade:"immediate_prorated" but
// the order gate landed mid-term upgrades at the full target
// monthly price, swallowing the paid remainder. Due =
// (target-current monthly cents) x remaining_days/30, ceil to
// the cent; free/expired pays full target. Downgrade, equal
// tier and corrupt/inverted pricing fail closed by name.
// price=null, sellable=0: this computes the due, payment
// opening stays reserved.
const TIERS = ["free", "entry", "medium", "advanced"] as const;
export type ProrationTier = (typeof TIERS)[number];
const DAY = 86400000;

export function planUpgradeProration(input: {
  current_tier: string;
  target_tier: string;
  current_monthly_cents: number;
  target_monthly_cents: number;
  expires_at: string | null;
  now: string;
}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, price: null, sellable: 0 });
  // Own-enumerable snapshot, read once (same gate auto-tier /
  // shop-ads carry): bare input.* reads let prototype-inherited
  // tiers/cents impersonate a declared upgrade nobody sent,
  // swallowed ghost sellable/price keys, re-invoked caller
  // getters on every read (a throwing getter crashed this
  // fail-closed core, a flipping one could pass the tier gate
  // as one pair and price as another), and a null/non-object
  // input threw instead of refusing by name. Producer shape is
  // plain JSON: own, enumerable, declared keys only.
  const DECLARED_KEYS = ["current_tier", "target_tier",
    "current_monthly_cents", "target_monthly_cents",
    "expires_at", "now"];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return fail("unexpected_input_keys");
  const ownNames = Object.getOwnPropertyNames(input);
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      ownNames.some((k) => !DECLARED_KEYS.includes(k) ||
        !Object.getOwnPropertyDescriptor(input, k)?.enumerable))
    return fail("unexpected_input_keys");
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of ownNames)
      snap[k] = (input as Record<string, unknown>)[k];
  } catch {
    return fail("input_unreadable");
  }
  input = snap as typeof input;
  const cur = TIERS.indexOf(input.current_tier as ProrationTier);
  const tgt = TIERS.indexOf(input.target_tier as ProrationTier);
  if (cur < 0 || tgt < 0) return fail("unknown_tier");
  if (tgt <= cur) return fail("not_an_upgrade");
  const { current_monthly_cents: cc, target_monthly_cents: tc } = input;
  // Same cents ceiling as the catalogue face: an unbounded
  // stored/config cents value quoted an astronomical due.
  if (!Number.isInteger(cc) || !Number.isInteger(tc) || cc < 0 || tc <= 0 ||
      cc > 99_999_999 || tc > 99_999_999)
    return fail("pricing_config_invalid");
  // Clock/expiry are producer ISO strings: Date.parse coerces
  // numbers (Date.parse(0) is year 2000) and arrays, so a
  // non-string clock silently planned against a fake date.
  if (typeof input.now !== "string") return fail("invalid_clock");
  const nowMs = Date.parse(input.now);
  if (Number.isNaN(nowMs)) return fail("invalid_clock");
  if (input.expires_at !== null && typeof input.expires_at !== "string")
    return fail("invalid_expiry");
  const expMs = input.expires_at === null ? null : Date.parse(input.expires_at);
  if (expMs !== null && Number.isNaN(expMs)) return fail("invalid_expiry");
  if (cur === 0 || expMs === null || expMs <= nowMs) {
    return {
      ok: true as const, kind: "full" as const,
      current_tier: input.current_tier, target_tier: input.target_tier,
      remaining_days: 0, due_cents: tc,
      due_zh: `新购${tc}分`, price: null, sellable: 0,
    };
  }
  if (tc <= cc) return fail("pricing_anomaly_target_not_higher");
  const remaining_days = Math.ceil((expMs - nowMs) / DAY);
  // Producer terms grant at most a year per order; stacked
  // renewals stay far inside a decade. A polluted far-future
  // expiry (year 9999) otherwise prorates millennia of diff
  // into the due. Unverifiable horizon fails closed.
  if (remaining_days > 3660) return fail("invalid_expiry");
  const due_cents = Math.max(1, Math.ceil(((tc - cc) * remaining_days) / 30));
  return {
    ok: true as const, kind: "prorated" as const,
    current_tier: input.current_tier, target_tier: input.target_tier,
    remaining_days, due_cents,
    due_zh: `剩余${remaining_days}天补差${due_cents}分`,
    price: null, sellable: 0,
  };
}
