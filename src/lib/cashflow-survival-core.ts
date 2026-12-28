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

const FIELDS = [
  "cash_units",
  "deferred_liability_units",
  "monthly_recognised_units",
  "monthly_burn_units",
] as const;

export function planCashflowSurvival(...rest: unknown[]) {
  if (rest.length !== 0) bad();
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
    sellable: 0 as const,
    purchasable: false,
  };
}

export function evaluateCashflowSurvival(input: {
  cash_units: number;
  deferred_liability_units: number;
  monthly_recognised_units: number;
  monthly_burn_units: number;
}, ...rest: unknown[]) {
  if (rest.length !== 0) bad();
  // Strict shape: plain object only, exactly the four fields as
  // own enumerable data properties. Extra keys (price, accepted,
  // purchasable, __proto__, symbols), arrays, class instances and
  // getters all fail closed instead of being silently ignored.
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) bad();
  const keys = Reflect.ownKeys(input);
  if (keys.length !== FIELDS.length) bad();
  const values = {} as Record<(typeof FIELDS)[number], number>;
  for (const field of FIELDS) {
    const desc = Object.getOwnPropertyDescriptor(input, field);
    if (!desc || !desc.enumerable || !("value" in desc)) bad();
    values[field] = desc.value;
  }
  const { cash_units: cash, deferred_liability_units: deferred,
    monthly_recognised_units: recognised, monthly_burn_units: burn } = values;
  for (const v of [cash, deferred, recognised, burn]) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 ||
        Object.is(v, -0) || v > Number.MAX_SAFE_INTEGER) bad();
  }
  if (deferred > cash || burn <= 0) bad();
  const spendable = cash - deferred;
  const runway = spendable / burn;
  const coverage = recognised / burn;
  // Tiny burn can overflow runway/coverage to Infinity, which
  // would fake survival_line_met; non-finite results fail closed.
  if (!Number.isFinite(spendable) || !Number.isFinite(runway) ||
      !Number.isFinite(coverage)) bad();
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
    sellable: 0 as const,
    purchasable: false,
  };
}
