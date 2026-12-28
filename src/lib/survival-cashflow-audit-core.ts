// Survival-first cashflow audit (掌舵人 2026-12-19: 不管什么
// 情况, 第一考虑团队和母舰的生存; 2026-12-23: 搞好后不怕
// 没钱发展了). Prepaid ledger and survival line existed as
// separate faces; this audit wires them end-to-end and checks
// the invariants: deferred liability fully reserved, spendable
// excludes deferred, refund liability equals deferred, future
// money never spent as earned, no auto-renew, price=null.
// Audit pass = invariants hold; survival_line_met is reported
// separately (coverage + runway gates). Relative units only.
//
// Own-face: the input is read as an own-enumerable snapshot,
// each declared field exactly once. Prototype-inherited
// counts/burn used to impersonate a survival book nobody
// declared, ghost keys (sellable/price) were silently
// swallowed and a throwing getter crashed unnamed. Inherited
// fields never enter the snapshot; undeclared, non-enumerable
// or symbol keys and throwing getters throw the named
// bad-input error.
import { aggregatePrepaidCashflow, planPrepaidCashflow } from "./prepaid-cashflow-core";
import { evaluateCashflowSurvival, planCashflowSurvival } from "./cashflow-survival-core";
import { planRevenueFuel } from "./revenue-fuel-core";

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
  const fuel = planRevenueFuel();
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    survival_first: true,
    // Candidate shares body (fuel face single source): survival
    // audit exposed no candidate_shares, so 40/30/20/10/0 was
    // invisible here while sibling revenue faces exposed it.
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    checks: [...CHECKS],
    reserve_policy: planCashflowSurvival().reserve_policy,
    survival_line: planCashflowSurvival().survival_line,
    price: null,
    purchasable: false,
  };
}

/** Own-enumerable declared-field snapshot, read once. Inherited
 * fields are absent, never impersonating a declared book;
 * undeclared / non-enumerable / symbol keys, arrays and
 * throwing getters throw the named bad-input error. */
function snapshotOwn<T extends object>(input: T, fields: readonly string[]): T {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !fields.includes(key)) bad();
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) bad();
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_survival_cashflow_audit_input")
      throw e;
    bad();
  }
  return out as T;
}

export function evaluateSurvivalCashflowAudit(rawInput: {
  counts: Parameters<typeof aggregatePrepaidCashflow>[0];
  monthly_burn_units: number;
}) {
  const input = snapshotOwn(rawInput, ["counts", "monthly_burn_units"]);
  if (!("counts" in input) || !("monthly_burn_units" in input)) bad();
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
  const fuel = planRevenueFuel();
  const candidate_ok =
    fuel.shares_are_candidate_not_final === true &&
    fuel.candidate_shares.cashout === 0 &&
    fuel.candidate_shares.owner_living_small_share <= 20 &&
    Object.values(fuel.candidate_shares).reduce<number>((a, b) => a + b, 0) === 100;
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
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    check_results,
    audit_pass: check_results.every((c) => c.pass) && candidate_ok,
    price: null,
    purchasable: false,
  };
}
