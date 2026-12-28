// Revenue allocation total (掌舵人 2026-12-23: 生存第一,
// 搞好后不怕没钱发展了). Fuel, ledger-acceptance and
// allocation-acceptance faces existed separately; no face
// cross-checked them as one verdict. This total aggregates:
// candidate fuel shares sum 100, ledger identity/pending,
// allocation recognised-only + platform 60-70 + survival
// buckets = platform net, cashout zero. Drift fails loudly.
// Relative units, price=null until 掌舵人 opens payment.
import { evaluateIncomeAllocation, planIncomeAllocationAcceptance, snapshotIncomeAllocationInput, type IncomeAllocationInput } from "./income-allocation-acceptance-core";
import { planRevenueFuel, REVENUE_FUEL_CANDIDATE_SHARES } from "./revenue-fuel-core";
import { planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";

const CHECKS = ["fuel_shares_sum_100","allocation_buckets_pinned","ledger_identity_pending","allocation_accepted","deferred_refunded_not_allocated","platform_share_60_70","survival_first","cashout_zero","price_null_not_purchasable"] as const;

// Bucket order = survival priority order; each bucket must equal
// platform net x its candidate share exactly. Sum-100 alone let
// running/owner shares swap while every bound check still passed.
const BUCKETS = [
  ["running_cost_units", "running_costs"],
  ["development_units", "development_token"],
  ["survival_reserve_units", "survival_reserve"],
  ["owner_living_units", "owner_living_small_share"],
] as const;

export function planRevenueAllocationTotal() {
  const fuel = planRevenueFuel();
  const ledger = planRevenueLedgerAcceptance();
  const alloc = planIncomeAllocationAcceptance();
  const sum = Object.values(REVENUE_FUEL_CANDIDATE_SHARES).reduce<number>((a,b)=>a+b,0);
  return {
    ok: true as const,
    state: "price_pending" as const,
    faces: ["revenue_fuel","revenue_ledger_acceptance","income_allocation_acceptance"] as const,
    checks: [...CHECKS],
    candidate_shares: { ...REVENUE_FUEL_CANDIDATE_SHARES },
    candidate_shares_sum: sum,
    shares_are_candidate_not_final: true,
    allocatable: alloc.allocatable,
    deferred_allocated: false,
    refunded_allocated: false,
    platform_share_pct: { ...alloc.platform_share_pct },
    direct_only_no_agent_split: alloc.direct_only_no_agent_split,
    allocation_priority: [...alloc.allocation_priority],
    owner_share_max: alloc.owner_share_max,
    owner_last_smallest: alloc.owner_last_smallest,
    ledger_identity: ledger.identity,
    pending: [...ledger.pending],
    cashout_units: 0,
    cost_exposed: false,
    sellable: fuel.sellable,
    transactions: fuel.transactions,
    price: null,
    purchasable: false,
  };
}

export function evaluateRevenueAllocationTotal(rawInput: IncomeAllocationInput) {
  // Snapshot once: this face re-reads bucket/cashout fields
  // after the allocation face, so a flipping getter could
  // otherwise pass each face against a different unit set.
  const input = snapshotIncomeAllocationInput(rawInput);
  const alloc = evaluateIncomeAllocation(input);
  const plan = planRevenueAllocationTotal();
  const platformNet = input.recognized_units - input.agent_share_units;
  const bucketsPinned = platformNet > 0 && REVENUE_FUEL_CANDIDATE_SHARES.cashout === 0 &&
    BUCKETS.every(([field, share]) =>
      Math.abs(input[field] - (platformNet * REVENUE_FUEL_CANDIDATE_SHARES[share]) / 100) <= 1e-9);
  const results: Record<(typeof CHECKS)[number], boolean> = {
    fuel_shares_sum_100: plan.candidate_shares_sum === 100,
    allocation_buckets_pinned: bucketsPinned,
    ledger_identity_pending: plan.ledger_identity === "cash=recognized+deferred+refunded" && plan.pending.includes("final_price"),
    allocation_accepted: alloc.accepted,
    deferred_refunded_not_allocated: plan.deferred_allocated === false && plan.refunded_allocated === false && !alloc.failed_checks.includes("buckets_equal_platform_net"),
    platform_share_60_70: !alloc.failed_checks.includes("platform_share_60_70"),
    survival_first: !alloc.failed_checks.includes("survival_first_fuel_majority") && !alloc.failed_checks.includes("owner_share_small_last"),
    cashout_zero: input.cashout_units === 0,
    price_null_not_purchasable: plan.price === null && alloc.price === null && plan.purchasable === false,
  };
  const failed_checks = CHECKS.filter((c)=>!results[c]);
  const round4 = (n: number) => Math.round(n * 10000) / 10000;
  return { ok: true as const, accepted: failed_checks.length===0, failed_checks, check_results: CHECKS.map((name)=>({name, pass: results[name]})), platform_net_units: alloc.platform_net_units, platform_share_of_agent_pct: alloc.platform_share_of_agent_pct, allocation_buckets: { running_cost_units: round4(input.running_cost_units), development_units: round4(input.development_units), survival_reserve_units: round4(input.survival_reserve_units), owner_living_units: round4(input.owner_living_units), cashout_units: round4(input.cashout_units) }, candidate_shares: { ...REVENUE_FUEL_CANDIDATE_SHARES }, shares_are_candidate_not_final: true, pending: plan.pending, price: null, purchasable: false };
}
