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
  return !!shares && typeof shares === "object" && !Array.isArray(shares) &&
    JSON.stringify(Object.keys(shares)) === JSON.stringify(Object.keys(REVENUE_FUEL_CANDIDATE_SHARES));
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

export interface RevenueFuelInput {
  recognised_units: number;
  deferred_liability_units: number;
  running_cost_units: number;
  development_units: number;
  survival_reserve_units: number;
  owner_living_units: number;
  cashout_units: number;
}

export function evaluateRevenueFuel(input: RevenueFuelInput) {
  if (!input || typeof input !== "object") bad();
  const {
    recognised_units: recognised,
    deferred_liability_units: deferred,
    running_cost_units: running,
    development_units: development,
    survival_reserve_units: reserve,
    owner_living_units: owner,
    cashout_units: cashout,
  } = input;
  for (const v of [recognised, deferred, running, development, reserve, owner, cashout]) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) bad();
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
  const vals = [shares.running_costs, shares.development_token, shares.survival_reserve, shares.owner_living_small_share, shares.cashout];
  for (const v of vals) if (typeof v !== "number" || !Number.isFinite(v) || v < 0) bad();
  const sum = vals.reduce((a, b) => a + b, 0);
  const checks = {
    shares_exact_key_order: exactKeyOrder,
    shares_sum_100: Math.abs(sum - 100) < 1e-9,
    cashout_zero: shares.cashout === 0,
    owner_share_small: shares.owner_living_small_share <= REVENUE_FUEL_OWNER_SHARE_MAX * 100 + 1e-9,
    survival_buckets_positive: shares.running_costs > 0 && shares.development_token > 0 && shares.survival_reserve > 0,
    fuel_majority: shares.running_costs + shares.development_token >= 50 - 1e-9,
    owner_last_smallest: shares.owner_living_small_share < shares.survival_reserve &&
      shares.owner_living_small_share <= shares.development_token &&
      shares.owner_living_small_share <= shares.running_costs,
  };
  const failed_checks = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  const c = REVENUE_FUEL_CANDIDATE_SHARES;
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    checks,
    shares_sum: round4(sum),
    candidate_exact: exactKeyOrder && shares.running_costs === c.running_costs && shares.development_token === c.development_token &&
      shares.survival_reserve === c.survival_reserve && shares.owner_living_small_share === c.owner_living_small_share &&
      shares.cashout === c.cashout,
    shares_are_candidate_not_final: true,
    price: null,
    purchasable: false,
  };
}
