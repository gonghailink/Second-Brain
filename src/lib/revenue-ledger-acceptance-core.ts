// Revenue ledger acceptance (掌舵人 2026-12-23: 搞好后不怕没钱
// 发展了; 生存第一). Prepaid, survival-audit and package-revenue
// faces existed separately; no face accepted the whole revenue
// ledger end-to-end. This acceptance wires them: subscriber mix
// -> prepaid aggregate (cash upfront, recognised monthly,
// deferred = refund liability) + shop/ads addon rows (另外收费,
// separate) -> package revenue identity cash=recognised+
// deferred+refunded -> survival audit invariants. Accepted only
// when every check passes; survival_line_met reported separately
// (ledger correct != survival line met). Relative units,
// price=null, pending final_price/payment/deployment reserved.
import { aggregatePrepaidCashflow } from "./prepaid-cashflow-core";
import { auditPackageRevenue, planPackageRevenueAudit, type RevenueRow } from "./package-revenue-audit-core";
import { evaluateSurvivalCashflowAudit } from "./survival-cashflow-audit-core";

function bad(): never {
  throw new Error("bad_revenue_ledger_acceptance_input");
}

const CHECKS = [
  "cash_identity",
  "ordinary_zero_revenue",
  "addon_separate_from_tier",
  "deferred_fully_reserved",
  "future_money_not_earned",
  "survival_audit_pass",
  "price_null_not_purchasable",
] as const;

export function planRevenueLedgerAcceptance() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    identity: planPackageRevenueAudit().identity,
    checks: [...CHECKS],
    pending: ["final_price", "payment_opening", "deployment"],
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function evaluateRevenueLedgerAcceptance(input: {
  counts: Parameters<typeof aggregatePrepaidCashflow>[0];
  monthly_burn_units: number;
  addon_rows: RevenueRow[];
}) {
  if (!input || typeof input !== "object" || !Array.isArray(input.addon_rows)) bad();
  for (const r of input.addon_rows) {
    if (!r || (r.source !== "shop" && r.source !== "ads")) bad();
  }
  const agg = aggregatePrepaidCashflow(input.counts);
  const surv = evaluateSurvivalCashflowAudit({ counts: input.counts, monthly_burn_units: input.monthly_burn_units });
  const tierRow: RevenueRow = {
    source: "advanced",
    cash_units: agg.cash_collected_units,
    recognized_units: agg.recognised_per_month_units,
    deferred_units: agg.deferred_liability_units,
    refunded_units: 0,
  };
  const rev = auditPackageRevenue([tierRow, ...input.addon_rows]);
  const plan = planPackageRevenueAudit();
  const results: Record<(typeof CHECKS)[number], boolean> = {
    cash_identity: rev.audited && !rev.failed_checks.includes("cash_identity"),
    ordinary_zero_revenue: plan.ordinary_revenue_units === 0,
    addon_separate_from_tier: plan.addon_separate_from_tier === true,
    deferred_fully_reserved: plan.deferred_fully_reserved === true && surv.audit_pass,
    future_money_not_earned: plan.future_money_counted_as_earned === false,
    survival_audit_pass: surv.audit_pass,
    price_null_not_purchasable: agg.price === null && rev.price === null && surv.price === null,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    check_results: CHECKS.map((name) => ({ name, pass: results[name] })),
    subscribers: agg.subscribers,
    totals: rev.totals,
    tier_cash_units: rev.tier_cash_units,
    addon_cash_units: rev.addon_cash_units,
    future_money_share: rev.future_money_share,
    survival_line_met: surv.survival_line_met,
    runway_months: surv.runway_months,
    coverage_ratio: surv.coverage_ratio,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}
