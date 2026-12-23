// Cashflow survival line (掌舵人 2026-12-19: 不管什么情况,
// 第一考虑团队和母舰的生存; 2026-12-23: 搞好后不怕没钱
// 发展了). Prepaid cashflow face ledgers future money; this
// face judges survival from it in RELATIVE units (price=null):
// deferred liability is fully reserved (refund liability), so
// spendable cash = cash - deferred, never spend unearned as
// earned. Runway = spendable / monthly burn; coverage =
// recognised per month / burn. Survival line met only when
// coverage >= 1 AND runway >= 6 months. Nothing purchasable
// until 掌舵人 opens payment and sets price.
import { planRevenueFuel } from "./revenue-fuel-core";

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bad(): never {
  throw new Error("bad_cashflow_survival_input");
}

export function planCashflowSurvival() {
  const fuel = planRevenueFuel();
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    survival_first: true,
    reserve_policy: "deferred_liability_fully_reserved" as const,
    spend_unearned_as_earned: false,
    runway_thresholds_months: { danger_below: 3, tight_below: 6, stable_below: 12 },
    survival_line: { coverage_ratio_min: 1, runway_months_min: 6 },
    // Candidate shares body (fuel face single source): survival
    // audit exposed it, this survival face did not, so
    // 40/30/20/10/0 was invisible where survival is judged.
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    price: null,
    purchasable: false,
  };
}

export function evaluateCashflowSurvival(input: {
  cash_units: number;
  deferred_liability_units: number;
  monthly_recognised_units: number;
  monthly_burn_units: number;
}) {
  if (!input || typeof input !== "object") bad();
  const { cash_units: cash, deferred_liability_units: deferred,
    monthly_recognised_units: recognised, monthly_burn_units: burn } = input;
  for (const v of [cash, deferred, recognised, burn]) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) bad();
  }
  if (deferred > cash || burn <= 0) bad();
  const spendable = cash - deferred;
  const runway = spendable / burn;
  const coverage = recognised / burn;
  const status = runway < 3 ? "danger" : runway < 6 ? "tight" : runway < 12 ? "stable" : "secure";
  return {
    ok: true as const,
    spendable_units: round4(spendable),
    reserved_units: round4(deferred),
    runway_months: round4(runway),
    coverage_ratio: round4(coverage),
    monthly_shortfall_units: round4(Math.max(0, burn - recognised)),
    status,
    survival_line_met: coverage >= 1 && runway >= 6,
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final: true,
    price: null,
    purchasable: false,
  };
}
