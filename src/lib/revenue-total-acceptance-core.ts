// Revenue total acceptance (收入总核验收, 掌舵人 2026-12-23:
// 搞好后不怕没钱发展了; 生存第一). Six revenue faces existed
// separately (package audit / ledger / fuel / income allocation /
// final / allocation total); no single verdict proved they agree.
// This total cross-checks: identity shared, ordinary zero, addons
// separate, deferred+refunded never allocated, platform 60-70,
// survival-first, cashout zero, pending reserved, price=null.
import { planPackageRevenueAudit } from "./package-revenue-audit-core";
import { planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { planRevenueFuel } from "./revenue-fuel-core";
import { evaluateRevenueAllocationTotal, planRevenueAllocationTotal } from "./revenue-allocation-total-core";
import { planRevenueFinalAcceptance } from "./revenue-final-acceptance-core";
import type { IncomeAllocationInput } from "./income-allocation-acceptance-core";

const FACES = ["package_revenue_audit","revenue_ledger_acceptance","revenue_fuel","income_allocation_acceptance","revenue_final_acceptance","revenue_allocation_total"] as const;
const CHECKS = ["identity_shared","ordinary_zero_addon_separate","deferred_refunded_not_allocated","allocation_total_accepted","survival_first_cashout_zero","pending_reserved","price_null_not_purchasable"] as const;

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
    checks: [...CHECKS],
    identity: audit.identity,
    ordinary_revenue_units: audit.ordinary_revenue_units,
    addon_separate_from_tier: audit.addon_separate_from_tier,
    deferred_allocated: total.deferred_allocated,
    refunded_allocated: total.refunded_allocated,
    platform_share_pct: { ...total.platform_share_pct },
    allocation_priority: [...fuel.allocation_priority],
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

export function evaluateRevenueTotalAcceptance(input: IncomeAllocationInput) {
  const alloc = evaluateRevenueAllocationTotal(input);
  const p = planRevenueTotalAcceptance();
  const results: Record<(typeof CHECKS)[number], boolean> = {
    identity_shared: p.identity === "cash=recognized+deferred+refunded",
    ordinary_zero_addon_separate: p.ordinary_revenue_units === 0 && p.addon_separate_from_tier === true,
    deferred_refunded_not_allocated: p.deferred_allocated === false && p.refunded_allocated === false,
    allocation_total_accepted: alloc.accepted,
    survival_first_cashout_zero: p.cashout_units === 0 && input.cashout_units === 0,
    pending_reserved: p.final_pending_matches && p.pending.includes("final_price"),
    price_null_not_purchasable: p.price === null && alloc.price === null && p.purchasable === false,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return { ok: true as const, accepted: failed_checks.length === 0, failed_checks, check_results: CHECKS.map((name) => ({ name, pass: results[name] })), pending: p.pending, price: null, purchasable: false };
}
