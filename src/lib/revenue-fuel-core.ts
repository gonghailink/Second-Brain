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
  const checks = {
    // Survival buckets funded before any owner share is taken.
    survival_before_owner: owner === 0 || (deferred > 0 && running > 0 && reserve > 0),
    owner_share_small: owner / recognised <= REVENUE_FUEL_OWNER_SHARE_MAX,
    no_cashout: cashout === 0,
    within_recognised: allocated <= recognised,
  };
  const verdict = Object.values(checks).every(Boolean) ? "pass" : "fail";
  return {
    ok: true as const,
    recognised_units: round4(recognised),
    fuel_units: round4(fuel),
    fuel_ratio: round4(fuel / recognised),
    allocated_units: round4(allocated),
    unallocated_units: round4(Math.max(0, recognised - allocated)),
    owner_share: round4(owner / recognised),
    checks,
    verdict,
    revenue_is_fuel_not_cashout: true,
    price: null,
    purchasable: false,
  };
}
