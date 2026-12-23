// Prepaid future-money cashflow (掌舵人 2026-12-23: 对, 我们可以
// 搞年份先收未来钱; 哈哈搞好后不怕没钱发展了). Annual/billing
// faces said "cash upfront, deferred monthly" but no cashflow
// ledger existed. This face is that ledger in RELATIVE units
// (1 unit = one month of list price; price=null, no money
// numbers, discount rates for quarterly/semiannual still
// candidates from BILLING_PERIODS single source): cash is
// collected upfront for the whole term, revenue recognised
// monthly over months granted, the unearned remainder is
// deferred liability and exactly the refund liability (human
// approved, unused months). Aggregate mix shows how much of
// collected cash is future money — survival cash first, earn
// it month by month. Nothing purchasable until 掌舵人 opens
// payment and sets price.
import { BILLING_PERIODS } from "./billing-period-ladder-core";
import { REVENUE_FUEL_CANDIDATE_SHARES } from "./revenue-fuel-core";

// Candidate shares body (fuel face single source): prepaid
// future-money face exposed no candidate_shares, so how
// recognised revenue would be allocated 40/30/20/10/0 was
// invisible here while sibling survival faces exposed it.
const candidateShares = () => ({
  candidate_shares: { ...REVENUE_FUEL_CANDIDATE_SHARES },
  shares_are_candidate_not_final: true,
});

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bad(): never {
  throw new Error("bad_prepaid_cashflow_input");
}

type PeriodKey = (typeof BILLING_PERIODS)[number]["period"];

function periodOf(key: unknown) {
  const p = BILLING_PERIODS.find((x) => x.period === key);
  if (!p) bad();
  return p!;
}

export function planPrepaidCashflow() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    cash_collected_upfront: true,
    revenue_recognition: "deferred_monthly" as const,
    refund_liability_basis: "deferred_unearned_human_approved" as const,
    auto_renew: false,
    ...candidateShares(),
    periods: BILLING_PERIODS.map((p) => {
      const perMonth = p.months_paid / p.months_granted;
      return {
        period: p.period,
        label_zh: p.label_zh,
        months_granted: p.months_granted,
        months_paid: p.months_paid,
        cash_collected_units: round4(p.months_paid),
        recognised_per_month_units: round4(perMonth),
        future_money_units: round4(p.months_paid - perMonth),
        price: null,
        purchasable: false,
      };
    }),
    price: null,
    purchasable: false,
  };
}

export function evaluatePrepaidCashflow(input: { period: PeriodKey; months_elapsed: number }) {
  if (!input || typeof input !== "object") bad();
  const p = periodOf(input.period);
  const elapsed = input.months_elapsed;
  if (typeof elapsed !== "number" || !Number.isFinite(elapsed) || elapsed < 0 || elapsed > p.months_granted) bad();
  const recognised = (p.months_paid / p.months_granted) * elapsed;
  const deferred = p.months_paid - recognised;
  return {
    ok: true as const,
    period: p.period,
    months_granted: p.months_granted,
    months_elapsed: elapsed,
    cash_collected_units: round4(p.months_paid),
    recognised_units: round4(recognised),
    deferred_liability_units: round4(deferred),
    refund_liability_units: round4(deferred),
    ...candidateShares(),
    price: null,
    purchasable: false,
  };
}

// Mix aggregate at signup moment (elapsed=0): total cash in hand
// now vs what is earned in month one; the rest is future money
// held against deferred liability — never spend it as earned.
export function aggregatePrepaidCashflow(counts: Partial<Record<PeriodKey, number>>) {
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) bad();
  let subscribers = 0;
  let cash = 0;
  let perMonth = 0;
  for (const p of BILLING_PERIODS) {
    const n = counts[p.period] ?? 0;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) bad();
    subscribers += n;
    cash += n * p.months_paid;
    perMonth += n * (p.months_paid / p.months_granted);
  }
  if (subscribers === 0) bad();
  const deferred = cash - perMonth;
  return {
    ok: true as const,
    subscribers,
    cash_collected_units: round4(cash),
    recognised_per_month_units: round4(perMonth),
    deferred_liability_units: round4(deferred),
    refund_liability_units: round4(deferred),
    future_money_share: round4(deferred / cash),
    ...candidateShares(),
    price: null,
    purchasable: false,
  };
}
