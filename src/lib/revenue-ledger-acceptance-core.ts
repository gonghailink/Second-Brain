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
//
// Own-face: the input, the subscriber counts and every addon
// row are read as own-enumerable snapshots, each declared
// field exactly once, and the SAME counts/rows snapshots feed
// every downstream face. Counts used to be re-read by the
// prepaid aggregate and again by the survival audit, so a
// flipping period getter could book one subscriber mix in the
// cash identity and another in the survival verdict; an addon
// row's source was checked here then re-read by the revenue
// audit, so a flipping source could pass as shop and book as
// tier. Prototype-inherited counts/addon rows impersonated a
// book nobody declared, ghost keys (sellable/price) were
// silently swallowed and a throwing getter crashed unnamed.
// Inherited fields never enter the snapshots; undeclared,
// non-enumerable or symbol keys, array holes/ghost properties
// and throwing getters throw the named bad-input error.
import { aggregatePrepaidCashflow } from "./prepaid-cashflow-core";
import { BILLING_PERIODS } from "./billing-period-ladder-core";
import { auditPackageRevenue, planPackageRevenueAudit, type RevenueRow } from "./package-revenue-audit-core";
import { evaluateSurvivalCashflowAudit } from "./survival-cashflow-audit-core";
import { planRevenueFuel } from "./revenue-fuel-core";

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
  const fuel = planRevenueFuel();
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    identity: planPackageRevenueAudit().identity,
    // Candidate shares body (fuel face single source): this was
    // the last revenue face exposing no candidate_shares, so
    // 40/30/20/10/0 was invisible here while every sibling
    // revenue/mothership face exposed it.
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    checks: [...CHECKS],
    pending: ["final_price", "payment_opening", "deployment"],
    cost_exposed: false,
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
    if (e instanceof Error && e.message === "bad_revenue_ledger_acceptance_input")
      throw e;
    bad();
  }
  return out as T;
}

const ROW_FIELDS = [
  "source", "cash_units", "recognized_units",
  "deferred_units", "refunded_units",
] as const;

/** Dense own-index addon rows, each row snapshotted once; the
 * source check and the revenue audit judge the same snapshot. */
function snapshotAddonRows(rawRows: unknown): RevenueRow[] {
  if (!Array.isArray(rawRows)) bad();
  const rows: RevenueRow[] = [];
  try {
    for (const key of Reflect.ownKeys(rawRows)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)
        || Number(key) >= rawRows.length) bad();
      const desc = Object.getOwnPropertyDescriptor(rawRows, key);
      if (!desc || !desc.enumerable) bad();
    }
    for (let i = 0; i < rawRows.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(rawRows, i)) bad();
      rows.push(snapshotOwn(rawRows[i], ROW_FIELDS) as RevenueRow);
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_revenue_ledger_acceptance_input")
      throw e;
    bad();
  }
  return rows;
}

export function evaluateRevenueLedgerAcceptance(rawInput: {
  counts: Parameters<typeof aggregatePrepaidCashflow>[0];
  monthly_burn_units: number;
  addon_rows: RevenueRow[];
}) {
  const input = snapshotOwn(rawInput, ["counts", "monthly_burn_units", "addon_rows"]);
  if (!("counts" in input) || !("monthly_burn_units" in input)
    || !("addon_rows" in input)) bad();
  // One counts snapshot for both the prepaid aggregate and the
  // survival audit: a flipping period getter is read once, so
  // both faces judge the same subscriber mix.
  const counts = snapshotOwn(
    input.counts, BILLING_PERIODS.map((p) => p.period));
  const addonRows = snapshotAddonRows(input.addon_rows);
  for (const r of addonRows) {
    if (r.source !== "shop" && r.source !== "ads") bad();
  }
  const agg = aggregatePrepaidCashflow(counts);
  const surv = evaluateSurvivalCashflowAudit({ counts, monthly_burn_units: input.monthly_burn_units });
  const tierRow: RevenueRow = {
    source: "advanced",
    cash_units: agg.cash_collected_units,
    recognized_units: agg.recognised_per_month_units,
    deferred_units: agg.deferred_liability_units,
    refunded_units: 0,
  };
  const rev = auditPackageRevenue([tierRow, ...addonRows]);
  const plan = planPackageRevenueAudit();
  const fuel = planRevenueFuel();
  const results: Record<(typeof CHECKS)[number], boolean> = {
    cash_identity: rev.audited && !rev.failed_checks.includes("cash_identity"),
    ordinary_zero_revenue: plan.ordinary_revenue_units === 0,
    addon_separate_from_tier: plan.addon_separate_from_tier === true,
    deferred_fully_reserved: plan.deferred_fully_reserved === true && surv.audit_pass,
    future_money_not_earned: plan.future_money_counted_as_earned === false,
    survival_audit_pass: surv.audit_pass && fuel.shares_are_candidate_not_final === true && fuel.candidate_shares.cashout === 0 && fuel.candidate_shares.owner_living_small_share <= 20 && Object.values(fuel.candidate_shares).reduce<number>((a, b) => a + b, 0) === 100,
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
    candidate_shares: { ...fuel.candidate_shares },
    shares_are_candidate_not_final: true,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}
