// Renewal price lock vs raise (掌舵人 2026-12-23: 价格要有竞争
// 力, 用户落地生根离不开我们的时候就是升价的时候; 年份先收
// 未来钱). A raise must not burn the rooted old users who made
// the ship: mid-term price never rises (prepaid future money is
// honoured), new users pay the current price, continuous
// renewals keep the old price for a locked number of cycles,
// then step toward the new price capped per cycle — never a
// jump. A raise needs 30 days notice before a renewal; short
// notice keeps the old price for that cycle. Lapsing beyond
// the grace window loses the lock and rejoining pays current
// price. Never automatic, approval-gated. price stays null,
// nothing purchasable until 掌舵人 opens payment.
import { ANNUAL_GRACE_DAYS } from "./annual-term-core";

export const LOCKED_RENEWAL_CYCLES = 2;
export const MAX_STEP_FRACTION_PER_CYCLE = 0.1;
export const NOTICE_DAYS_REQUIRED = 30;

export function planRenewalPriceLock() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    mid_term_raise: false,
    new_users_pay_current_price: true,
    continuous_renewal_locks_old_price: true,
    locked_renewal_cycles: LOCKED_RENEWAL_CYCLES,
    max_step_fraction_per_cycle: MAX_STEP_FRACTION_PER_CYCLE,
    notice_days_required: NOTICE_DAYS_REQUIRED,
    lapse_grace_days: ANNUAL_GRACE_DAYS,
    lapse_loses_lock: true,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}

function bad(): never {
  throw new Error("bad_renewal_price_lock_input");
}

export interface RenewalPriceLockInput {
  is_existing: boolean;
  renewals_since_raise: number;
  days_lapsed: number;
  notice_days_given: number;
}

export function evaluateRenewalPriceLock(input: RenewalPriceLockInput) {
  // Own-enumerable snapshot, read once (same gate auto-tier /
  // proration carry): bare input.* reads let prototype-inherited
  // is_existing/notice impersonate a rooted user nobody declared,
  // swallowed ghost sellable/price keys, and re-invoked caller
  // getters on every read — a throwing getter crashed the gate,
  // a flipping notice/renewals getter could pass validation as
  // one value and decide the price basis as another. Producer
  // shape is plain JSON: own, enumerable, declared keys only.
  const DECLARED_KEYS = ["is_existing", "renewals_since_raise",
    "days_lapsed", "notice_days_given"];
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const ownNames = Object.getOwnPropertyNames(input);
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      ownNames.some((k) => !DECLARED_KEYS.includes(k) ||
        !Object.getOwnPropertyDescriptor(input, k)?.enumerable))
    bad();
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of ownNames)
      snap[k] = (input as unknown as Record<string, unknown>)[k];
  } catch {
    bad();
  }
  input = snap as unknown as RenewalPriceLockInput;
  if (typeof input.is_existing !== "boolean") bad();
  // Counts are producer-bounded: an unbounded notice_days_given
  // (1e308 is an "integer") faked sufficient notice, and huge
  // renewal/lapse counts are not shapes any producer writes.
  const BOUNDS: Array<[number, number]> = [
    [input.renewals_since_raise, 10_000],
    [input.days_lapsed, 36_500],
    [input.notice_days_given, 3_650],
  ];
  for (const [v, cap] of BOUNDS) {
    if (!Number.isSafeInteger(v) || v < 0 || v > cap) bad();
  }
  const notice_sufficient = input.notice_days_given >= NOTICE_DAYS_REQUIRED;
  const continuous = input.is_existing && input.days_lapsed <= ANNUAL_GRACE_DAYS;
  let price_basis: "locked_old_price" | "capped_step_toward_new" | "current_new_price";
  if (!continuous) price_basis = "current_new_price";
  else if (input.renewals_since_raise <= LOCKED_RENEWAL_CYCLES || !notice_sufficient)
    price_basis = "locked_old_price";
  else price_basis = "capped_step_toward_new";
  return {
    ok: true as const,
    price_basis,
    lock_preserved: continuous,
    notice_sufficient,
    notice_days_required: NOTICE_DAYS_REQUIRED,
    locked_renewal_cycles: LOCKED_RENEWAL_CYCLES,
    max_step_fraction_per_cycle: MAX_STEP_FRACTION_PER_CYCLE,
    lapse_grace_days: ANNUAL_GRACE_DAYS,
    mid_term_raise: false,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}
