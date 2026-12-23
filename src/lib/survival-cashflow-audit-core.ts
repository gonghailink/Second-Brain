// Survival-first cashflow audit (掌舵人 2026-12-19: 不管什么
// 情况, 第一考虑团队和母舰的生存; 2026-12-23: 搞好后不怕
// 没钱发展了). Prepaid ledger and survival line existed as
// separate faces; this audit wires them end-to-end and checks
// the invariants: deferred liability fully reserved, spendable
// excludes deferred, refund liability equals deferred, future
// money never spent as earned, no auto-renew, price=null.
// Audit pass = invariants hold; survival_line_met is reported
// separately (coverage + runway gates). Relative units only.
import { aggregatePrepaidCashflow, planPrepaidCashflow } from "./prepaid-cashflow-core";
import { evaluateCashflowSurvival, planCashflowSurvival } from "./cashflow-survival-core";

function bad(): never {
  throw new Error("bad_survival_cashflow_audit_input");
}

const CHECKS = [
  "deferred_fully_reserved",
  "spendable_excludes_deferred",
  "refund_equals_deferred",
  "future_money_not_spent_as_earned",
  "no_auto_renew",
  "price_null_not_purchasable",
] as const;

export function planSurvivalCashflowAudit() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    survival_first: true,
    checks: [...CHECKS],
    reserve_policy: planCashflowSurvival().reserve_policy,
    survival_line: planCashflowSurvival().survival_line,
    price: null,
    purchasable: false,
  };
}

export function evaluateSurvivalCashflowAudit(input: {
  counts: Parameters<typeof aggregatePrepaidCashflow>[0];
  monthly_burn_units: number;
}) {
  if (!input || typeof input !== "object") bad();
  const agg = aggregatePrepaidCashflow(input.counts);
  const surv = evaluateCashflowSurvival({
    cash_units: agg.cash_collected_units,
    deferred_liability_units: agg.deferred_liability_units,
    monthly_recognised_units: agg.recognised_per_month_units,
    monthly_burn_units: input.monthly_burn_units,
  });
  const eps = 0.001;
  const results: Record<(typeof CHECKS)[number], boolean> = {
    deferred_fully_reserved: Math.abs(surv.reserved_units - agg.deferred_liability_units) < eps,
    spendable_excludes_deferred:
      Math.abs(surv.spendable_units - (agg.cash_collected_units - agg.deferred_liability_units)) < eps,
    refund_equals_deferred: Math.abs(agg.refund_liability_units - agg.deferred_liability_units) < eps,
    future_money_not_spent_as_earned: surv.spendable_units <= agg.recognised_per_month_units + eps,
    no_auto_renew: planPrepaidCashflow().auto_renew === false,
    price_null_not_purchasable: agg.price === null && agg.purchasable === false && surv.price === null,
  };
  const check_results = CHECKS.map((name) => ({ name, pass: results[name] }));
  return {
    ok: true as const,
    subscribers: agg.subscribers,
    cash_collected_units: agg.cash_collected_units,
    deferred_liability_units: agg.deferred_liability_units,
    recognised_per_month_units: agg.recognised_per_month_units,
    spendable_units: surv.spendable_units,
    runway_months: surv.runway_months,
    coverage_ratio: surv.coverage_ratio,
    status: surv.status,
    survival_line_met: surv.survival_line_met,
    check_results,
    audit_pass: check_results.every((c) => c.pass),
    price: null,
    purchasable: false,
  };
}
