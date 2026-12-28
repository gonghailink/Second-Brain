// Revenue FINAL acceptance (收入验收收尾, 掌舵人 2026-12-23:
// 搞好后不怕没钱发展了; 生存第一, 营业只是开始我们是永久的).
// Ledger acceptance proved cash identity + survival invariants,
// revenue-fuel proved allocation discipline, but nothing closed
// the loop money-in -> allocated. This closing face wires them:
// inflow pool (cash collected) first reserves the full deferred
// liability slice, the recognised remainder is allocated by
// candidate shares (running/development/reserve/owner-last,
// cash-out zero). Accepted only when ledger + fuel checks all
// pass; survival_line_met reported separately (accepted !=
// survival line met). Relative units, price=null, pending
// final_price/payment/deployment reserved to 掌舵人.
import { evaluateRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { candidateSharesExactKeyOrder, evaluateAllocationShares, evaluateRevenueFuel, planRevenueFuel } from "./revenue-fuel-core";
import type { RevenueRow } from "./package-revenue-audit-core";

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bad(): never {
  throw new Error("bad_revenue_final_acceptance_input");
}

const CHECKS = [
  "ledger_accepted",
  "fuel_allocation_pass",
  "allocation_shares_reverified",
  "allocation_shares_exact_key_order",
  "survival_before_owner",
  "no_cashout",
  "deferred_reserved_not_spent",
  "addon_separate_from_tier",
  "price_null_not_purchasable",
] as const;

export interface AllocationShares {
  running_costs: number;
  development_token: number;
  survival_reserve: number;
  owner_living_small_share: number;
  cashout: number;
}

export function planRevenueFinalAcceptance() {
  const fuel = planRevenueFuel();
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    checks: [...CHECKS],
    allocation_priority: fuel.allocation_priority,
    candidate_shares: fuel.candidate_shares,
    shares_are_candidate_not_final: true,
    revenue_is_fuel_not_cashout: true,
    pending: ["final_price", "payment_opening", "deployment"],
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function evaluateRevenueFinalAcceptance(input: {
  counts: Parameters<typeof evaluateRevenueLedgerAcceptance>[0]["counts"];
  monthly_burn_units: number;
  addon_rows: RevenueRow[];
  allocation_shares?: AllocationShares;
}) {
  if (!input || typeof input !== "object") bad();
  const rawShares = input.allocation_shares ?? planRevenueFuel().candidate_shares;
  // Backend key order named on this face: reordered/ghost/array
  // shares fail as allocation_shares_exact_key_order, not only
  // buried in allocation_shares_reverified (array used to throw).
  const sharesExactKeyOrder = candidateSharesExactKeyOrder(rawShares);
  const shares = (rawShares && typeof rawShares === "object" && !Array.isArray(rawShares)
    ? rawShares : planRevenueFuel().candidate_shares) as AllocationShares;
  for (const v of [shares.running_costs, shares.development_token, shares.survival_reserve, shares.owner_living_small_share, shares.cashout]) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) bad();
  }
  const ledger = evaluateRevenueLedgerAcceptance({
    counts: input.counts,
    monthly_burn_units: input.monthly_burn_units,
    addon_rows: input.addon_rows,
  });
  const recognised = ledger.totals.recognized_units;
  const deferred = ledger.totals.deferred_units;
  const pool = ledger.totals.cash_units;
  if (!(pool > 0) || !(recognised > 0)) bad();
  const pct = (share: number) => (recognised * share) / 100;
  const fuel = evaluateRevenueFuel({
    // Fuel pool = cash inflow: deferred slice reserved first,
    // recognised remainder allocated; refunded stays unallocated.
    recognised_units: pool,
    deferred_liability_units: deferred,
    running_cost_units: pct(shares.running_costs),
    development_units: pct(shares.development_token),
    survival_reserve_units: pct(shares.survival_reserve),
    owner_living_units: pct(shares.owner_living_small_share),
    cashout_units: pct(shares.cashout),
  });
  const ledgerCheck = (name: string) =>
    ledger.check_results.find((c) => c.name === name)?.pass === true;
  const results: Record<(typeof CHECKS)[number], boolean> = {
    ledger_accepted: ledger.accepted,
    fuel_allocation_pass: fuel.verdict === "pass",
    allocation_shares_reverified: evaluateAllocationShares(rawShares as AllocationShares).accepted,
    allocation_shares_exact_key_order: sharesExactKeyOrder,
    survival_before_owner: fuel.checks.survival_before_owner,
    no_cashout: fuel.checks.no_cashout && shares.cashout === 0,
    deferred_reserved_not_spent:
      ledgerCheck("deferred_fully_reserved") && ledgerCheck("future_money_not_earned"),
    addon_separate_from_tier: ledgerCheck("addon_separate_from_tier"),
    price_null_not_purchasable: ledger.price === null && fuel.price === null,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    check_results: CHECKS.map((name) => ({ name, pass: results[name] })),
    totals: ledger.totals,
    allocation: {
      pool_units: round4(pool),
      deferred_reserved_units: round4(deferred),
      recognised_units: round4(recognised),
      running_cost_units: round4(pct(shares.running_costs)),
      development_units: round4(pct(shares.development_token)),
      survival_reserve_units: round4(pct(shares.survival_reserve)),
      owner_living_units: round4(pct(shares.owner_living_small_share)),
      cashout_units: round4(pct(shares.cashout)),
      allocated_units: fuel.allocated_units,
      unallocated_units: fuel.unallocated_units,
      fuel_ratio: fuel.fuel_ratio,
    },
    // Expose the shares actually evaluated + key-order verdict:
    // consumer must see which share set was checked, not guess.
    // Array/garbage shares echo null (fail-closed, never fake).
    allocation_shares: rawShares && typeof rawShares === "object" && !Array.isArray(rawShares)
      ? { ...rawShares } : null,
    allocation_shares_exact_key_order: sharesExactKeyOrder,
    shares_are_candidate_not_final: true,
    survival_line_met: ledger.survival_line_met,
    runway_months: ledger.runway_months,
    coverage_ratio: ledger.coverage_ratio,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}
