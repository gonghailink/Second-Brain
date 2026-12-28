// Revenue total acceptance (收入总核验收, 掌舵人 2026-12-23:
// 搞好后不怕没钱发展了; 生存第一). Six revenue faces existed
// separately (package audit / ledger / fuel / income allocation /
// final / allocation total); no single verdict proved they agree.
// This total cross-checks: identity shared, ordinary zero, addons
// separate, deferred+refunded never allocated, platform 60-70,
// survival-first, cashout zero, pending reserved, price=null.
import { auditPackageRevenue, planPackageRevenueAudit } from "./package-revenue-audit-core";
import { evaluateRevenueLedgerAcceptance, planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { evaluateRevenueFuel, planRevenueFuel } from "./revenue-fuel-core";
import { evaluateRevenueAllocationTotal, planRevenueAllocationTotal } from "./revenue-allocation-total-core";
import { evaluateRevenueFinalAcceptance, planRevenueFinalAcceptance } from "./revenue-final-acceptance-core";
import { evaluateIncomeAllocation, snapshotIncomeAllocationInput, type IncomeAllocationInput } from "./income-allocation-acceptance-core";

const FACES = ["package_revenue_audit","revenue_ledger_acceptance","revenue_fuel","income_allocation_acceptance","revenue_final_acceptance","revenue_allocation_total"] as const;
const CHECKS = ["identity_shared","ordinary_zero_addon_separate","deferred_refunded_not_allocated","allocation_total_accepted","survival_first_cashout_zero","pending_reserved","six_faces_all_accepted","price_null_not_purchasable"] as const;

// Canonical balanced sample (relative units, sample only —
// transactions=0): every face evaluator truly runs, so a face
// regression turns this total red instead of hiding behind
// static plan fields.
const SAMPLE_INPUT: IncomeAllocationInput = { recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5, agent_channel_recognized_units: 40, platform_from_agent_units: 26, agent_share_units: 14, running_cost_units: 34.4, development_units: 25.8, survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0 };
const LEDGER_SAMPLE = { counts: { annual: 10, monthly: 5 }, monthly_burn_units: 1, addon_rows: [{ source: "shop" as const, cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }] };
export function evaluateSixRevenueFaces(rawInput: IncomeAllocationInput) {
  // Snapshot once: six faces read the same unit set, so a
  // flipping getter cannot pass each face against another.
  const input = snapshotIncomeAllocationInput(rawInput);
  return {
    package_revenue_audit: auditPackageRevenue([
      { source: "medium", cash_units: 10, recognized_units: 1, deferred_units: 9, refunded_units: 0 },
      { source: "advanced", cash_units: 20, recognized_units: 2, deferred_units: 17, refunded_units: 1 },
      { source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 },
    ]).audited,
    revenue_ledger_acceptance: evaluateRevenueLedgerAcceptance(LEDGER_SAMPLE).accepted,
    revenue_fuel: evaluateRevenueFuel({ recognised_units: input.recognized_units + input.deferred_reserved_units + input.refunded_units, deferred_liability_units: input.deferred_reserved_units, running_cost_units: input.running_cost_units, development_units: input.development_units, survival_reserve_units: input.survival_reserve_units, owner_living_units: input.owner_living_units, cashout_units: input.cashout_units }).verdict === "pass",
    income_allocation_acceptance: evaluateIncomeAllocation(input).accepted,
    revenue_final_acceptance: evaluateRevenueFinalAcceptance(LEDGER_SAMPLE).accepted,
    revenue_allocation_total: evaluateRevenueAllocationTotal(input).accepted,
  };
}

export function planRevenueTotalAcceptance() {
  const audit = planPackageRevenueAudit();
  const ledger = planRevenueLedgerAcceptance();
  const fuel = planRevenueFuel();
  const total = planRevenueAllocationTotal();
  const fin = planRevenueFinalAcceptance();
  return {
    ok: true as const,
    state: "price_pending" as const,
    faces: [...FACES],
    face_verdicts: evaluateSixRevenueFaces(SAMPLE_INPUT),
    face_sample_basis: "canonical_sample_relative_units" as const,
    checks: [...CHECKS],
    identity: audit.identity,
    ordinary_revenue_units: audit.ordinary_revenue_units,
    addon_separate_from_tier: audit.addon_separate_from_tier,
    deferred_allocated: total.deferred_allocated,
    refunded_allocated: total.refunded_allocated,
    platform_share_pct: { ...total.platform_share_pct },
    allocation_priority: [...fuel.allocation_priority],
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    cashout_units: 0,
    sellable: fuel.sellable,
    transactions: fuel.transactions,
    pending: [...ledger.pending],
    final_pending_matches: JSON.stringify(fin.pending) === JSON.stringify(ledger.pending),
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function evaluateRevenueTotalAcceptance(rawInput: IncomeAllocationInput) {
  const input = snapshotIncomeAllocationInput(rawInput);
  const alloc = evaluateRevenueAllocationTotal(input);
  const face_verdicts = evaluateSixRevenueFaces(input);
  const p = planRevenueTotalAcceptance();
  const results: Record<(typeof CHECKS)[number], boolean> = {
    identity_shared: p.identity === "cash=recognized+deferred+refunded",
    ordinary_zero_addon_separate: p.ordinary_revenue_units === 0 && p.addon_separate_from_tier === true,
    deferred_refunded_not_allocated: p.deferred_allocated === false && p.refunded_allocated === false,
    allocation_total_accepted: alloc.accepted,
    survival_first_cashout_zero: p.cashout_units === 0 && input.cashout_units === 0 && p.shares_are_candidate_not_final === true && p.candidate_shares.cashout === 0 && p.candidate_shares.owner_living_small_share <= 20 && Object.values(p.candidate_shares).reduce<number>((a, b) => a + b, 0) === 100,
    pending_reserved: p.final_pending_matches && p.pending.includes("final_price"),
    six_faces_all_accepted: FACES.every((f) => face_verdicts[f] === true),
    price_null_not_purchasable: p.price === null && alloc.price === null && p.purchasable === false,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return { ok: true as const, accepted: failed_checks.length === 0, failed_checks, check_results: CHECKS.map((name) => ({ name, pass: results[name] })), face_verdicts, candidate_shares: { ...p.candidate_shares }, shares_are_candidate_not_final: true, pending: p.pending, price: null, purchasable: false };
}
