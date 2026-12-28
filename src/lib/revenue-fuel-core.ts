// Revenue fuel audit (掌舵人: 营业只是开始, 我们是永久的;
// 生存第一 2026-12-19; 搞好后不怕没钱发展了 2026-12-23).
// Revenue is fuel for the mother ship, not cash-out: recognised
// revenue is allocated survival-first — deferred liability
// reserved, then running costs, then development/token fuel,
// then survival reserve, and only a small owner-living share
// last. Cash-out share is zero; public paid costs pass through
// to paid users, capacity is never rented for users. Candidate
// shares are mechanism only, not final (price=null, sellable=0,
// transactions=0 until 掌舵人 opens payment). Units are
// relative recognised-revenue units, never currency.
//
// Own-face: both evaluators read an own-enumerable snapshot,
// each declared field exactly once. Prototype-inherited units
// used to impersonate an allocation nobody declared, ghost
// keys (sellable/price) were silently swallowed, a throwing
// getter crashed unnamed, a flipping share getter could pass
// the sum check against one share set and the discipline
// checks against another, and unbounded units booked Infinity
// totals. Inherited fields never enter the snapshot;
// undeclared, non-enumerable or symbol keys and throwing
// getters throw the named bad-input error (shares keep their
// established fail-by-name return for ghost/reordered/array
// shapes, and inherited shares fail that same way instead of
// impersonating a declared set).
const round4 = (n: number) => Math.round(n * 10000) / 10000;

export const REVENUE_FUEL_CANDIDATE_SHARES = {
  running_costs: 40,
  development_token: 30,
  survival_reserve: 20,
  owner_living_small_share: 10,
  cashout: 0,
} as const;

export const REVENUE_FUEL_OWNER_SHARE_MAX = 0.2;

// Backend exact key order for candidate shares: shared by every
// evaluator accepting allocation_shares, so reordered/ghost/array
// shares fail by name on each face, not only downstream.
export function candidateSharesExactKeyOrder(shares: unknown): boolean {
  if (!shares || typeof shares !== "object" || Array.isArray(shares)) return false;
  try {
    // Own keys only, all enumerable strings: a hidden ghost key
    // (non-enumerable or symbol sellable/price) breaks the exact
    // producer shape just like a visible one. Descriptors do
    // not invoke getters, so this never crashes on a trap.
    const keys = Reflect.ownKeys(shares);
    for (const key of keys) {
      if (typeof key !== "string") return false;
      const desc = Object.getOwnPropertyDescriptor(shares, key);
      if (!desc || !desc.enumerable) return false;
    }
    return JSON.stringify(keys) ===
      JSON.stringify(Object.keys(REVENUE_FUEL_CANDIDATE_SHARES));
  } catch {
    return false;
  }
}

export function planRevenueFuel() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "recognised_revenue_units" as const,
    revenue_is_fuel_not_cashout: true,
    permanent_operation: true,
    survival_first: true,
    allocation_priority: [
      "deferred_liability_reserve",
      "running_costs",
      "development_token",
      "survival_reserve",
      "owner_living_small_share",
    ] as const,
    candidate_shares: { ...REVENUE_FUEL_CANDIDATE_SHARES },
    shares_are_candidate_not_final: true,
    owner_share_max: REVENUE_FUEL_OWNER_SHARE_MAX,
    // Owner-last is a plan promise, not only an evaluate check:
    // income-allocation plan exposed it, fuel plan did not, so a
    // drifted pack rendered survival-first with owner not last.
    owner_last_smallest: true,
    public_paid_costs_pass_through: true,
    never_rent_capacity_for_users: true,
    sellable: 0,
    transactions: 0,
    price: null,
    purchasable: false,
  };
}

function bad(): never {
  throw new Error("bad_revenue_fuel_input");
}

// Producer units are recognised-revenue aggregates (the package
// audit caps each source at 1e9, four sources feed the pool);
// the cap sits far above that while keeping every total and
// ratio finite.
const MAX_UNITS = 1_000_000_000_000;

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key or a throwing
 * getter. Inherited fields are absent, never impersonating.
 * With allowGhost, undeclared enumerable string keys are
 * ignored instead (the shares face names them through the
 * exact-key-order check rather than throwing). */
function snapshotDeclared(
  input: unknown,
  declared: readonly string[],
  allowGhost = false,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string") {
        if (allowGhost) continue;
        return null;
      }
      if (!declared.includes(key)) {
        if (allowGhost) continue;
        return null;
      }
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) {
        // Shares face: a hidden declared share reads absent and
        // fails by name below, like an inherited one.
        if (allowGhost) continue;
        return null;
      }
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

export interface RevenueFuelInput {
  recognised_units: number;
  deferred_liability_units: number;
  running_cost_units: number;
  development_units: number;
  survival_reserve_units: number;
  owner_living_units: number;
  cashout_units: number;
}

const FUEL_FIELDS = [
  "recognised_units", "deferred_liability_units", "running_cost_units",
  "development_units", "survival_reserve_units", "owner_living_units",
  "cashout_units",
] as const;

export function evaluateRevenueFuel(input: RevenueFuelInput) {
  const snap = snapshotDeclared(input, FUEL_FIELDS);
  if (!snap) bad();
  const recognised = snap.recognised_units as number;
  const deferred = snap.deferred_liability_units as number;
  const running = snap.running_cost_units as number;
  const development = snap.development_units as number;
  const reserve = snap.survival_reserve_units as number;
  const owner = snap.owner_living_units as number;
  const cashout = snap.cashout_units as number;
  for (const v of [recognised, deferred, running, development, reserve, owner, cashout]) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0
      || v > MAX_UNITS) bad();
  }
  if (recognised <= 0) bad();
  const fuel = running + development;
  const allocated = deferred + running + development + reserve + owner + cashout;
  // Units mirror the share discipline (份额核查): share checks
  // were strengthened first, but unit allocations feeding final/
  // total acceptance could still pass with fuel a minority,
  // owner the biggest bucket, or zero development.
  const allocatable = running + development + reserve + owner + cashout;
  const checks = {
    // Survival buckets funded before any owner share is taken.
    survival_before_owner: owner === 0 || (deferred > 0 && running > 0 && reserve > 0),
    owner_share_small: owner / recognised <= REVENUE_FUEL_OWNER_SHARE_MAX,
    no_cashout: cashout === 0,
    within_recognised: allocated <= recognised,
    survival_buckets_positive: running > 0 && development > 0 && reserve > 0,
    fuel_majority: allocatable > 0 && fuel >= allocatable / 2 - 1e-9,
    owner_last_smallest: owner < reserve && owner <= development && owner <= running,
    // Mirror the share cap denominator: shares cap owner at 20%
    // of allocatable, but units capped only owner/recognised, so
    // inflating recognised (deferred/refunded pool) diluted an
    // oversized owner slice of allocatable into a pass.
    owner_share_of_allocatable_small: allocatable > 0 &&
      owner / allocatable <= REVENUE_FUEL_OWNER_SHARE_MAX + 1e-9,
  };
  const failed_checks = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  const verdict = failed_checks.length === 0 ? "pass" : "fail";
  return {
    ok: true as const,
    recognised_units: round4(recognised),
    fuel_units: round4(fuel),
    fuel_ratio: round4(fuel / recognised),
    allocated_units: round4(allocated),
    unallocated_units: round4(Math.max(0, recognised - allocated)),
    owner_share: round4(owner / recognised),
    allocatable_units: round4(allocatable),
    owner_share_of_allocatable: allocatable > 0 ? round4(owner / allocatable) : null,
    checks,
    failed_checks,
    verdict,
    revenue_is_fuel_not_cashout: true,
    price: null,
    purchasable: false,
  };
}

export interface AllocationSharesInput {
  running_costs: number;
  development_token: number;
  survival_reserve: number;
  owner_living_small_share: number;
  cashout: number;
}

const SHARE_FIELDS = [
  "running_costs", "development_token", "survival_reserve",
  "owner_living_small_share", "cashout",
] as const;

// Share reverify (份额复核): custom allocation shares used to be
// checked only non-negative, so sum!=100 / near-zero survival
// buckets / owner-not-last drift passed final acceptance.
// Candidate shares stay not-final, but any share set must keep
// the survival discipline exactly.
export function evaluateAllocationShares(shares: AllocationSharesInput) {
  if (!shares || typeof shares !== "object") bad();
  // Exact key order (候选份额键序): value pins alone let reordered /
  // ghost-bucket / array shares pass as candidate-exact.
  const exactKeyOrder = candidateSharesExactKeyOrder(shares);
  if (Array.isArray(shares)) {
    return { ok: true as const, accepted: false, failed_checks: ["shares_exact_key_order"],
      checks: { shares_exact_key_order: false, shares_sum_100: false, cashout_zero: false,
        owner_share_small: false, survival_buckets_positive: false, fuel_majority: false, owner_last_smallest: false },
      shares_sum: 0, candidate_exact: false, shares_are_candidate_not_final: true, price: null, purchasable: false };
  }
  const snap = snapshotDeclared(shares, SHARE_FIELDS, true);
  if (!snap) bad();
  // A declared share present only through the prototype was
  // never declared by this caller: fail by name like the
  // array shape instead of impersonating a declared set.
  // Wholly missing shares keep the established named throw.
  const inheritedOnly = SHARE_FIELDS.some(
    (f) => !(f in snap) && f in shares);
  if (inheritedOnly) {
    return { ok: true as const, accepted: false, failed_checks: ["shares_exact_key_order"],
      checks: { shares_exact_key_order: false, shares_sum_100: false, cashout_zero: false,
        owner_share_small: false, survival_buckets_positive: false, fuel_majority: false, owner_last_smallest: false },
      shares_sum: 0, candidate_exact: false, shares_are_candidate_not_final: true, price: null, purchasable: false };
  }
  const running = snap.running_costs as number;
  const development = snap.development_token as number;
  const reserve = snap.survival_reserve as number;
  const owner = snap.owner_living_small_share as number;
  const cashout = snap.cashout as number;
  const vals = [running, development, reserve, owner, cashout];
  // Shares are percents of allocatable; past 100 is not a
  // producer shape and unbounded shares booked Infinity sums.
  for (const v of vals) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0
      || v > 100) bad();
  }
  const sum = vals.reduce((a, b) => a + b, 0);
  const checks = {
    shares_exact_key_order: exactKeyOrder,
    shares_sum_100: Math.abs(sum - 100) < 1e-9,
    cashout_zero: cashout === 0,
    owner_share_small: owner <= REVENUE_FUEL_OWNER_SHARE_MAX * 100 + 1e-9,
    survival_buckets_positive: running > 0 && development > 0 && reserve > 0,
    fuel_majority: running + development >= 50 - 1e-9,
    owner_last_smallest: owner < reserve &&
      owner <= development &&
      owner <= running,
  };
  const failed_checks = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  const c = REVENUE_FUEL_CANDIDATE_SHARES;
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    checks,
    shares_sum: round4(sum),
    candidate_exact: exactKeyOrder && running === c.running_costs && development === c.development_token &&
      reserve === c.survival_reserve && owner === c.owner_living_small_share &&
      cashout === c.cashout,
    shares_are_candidate_not_final: true,
    price: null,
    purchasable: false,
  };
}
