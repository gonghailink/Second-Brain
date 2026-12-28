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
//
// Own-face: both evaluators read an own-enumerable snapshot,
// each declared field exactly once. Prototype-inherited period
// counts used to impersonate subscribers (and cash) nobody
// declared, ghost keys (sellable/price) were silently
// swallowed, a throwing getter crashed unnamed, a flipping
// count getter could book one mix here and another when the
// survival / same-ledger faces re-read the same counts, and
// an unbounded integer count (1e308 is an integer) booked
// Infinity cash. Inherited fields never enter the snapshot;
// undeclared, non-enumerable or symbol keys and throwing
// getters throw the named bad-input error.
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

// Producer counts are subscriber mixes (planning scale is
// >100k users; the renewal ledger caps people at 1e8). The
// same cap per period keeps cash arithmetic exact and finite.
const MAX_COUNT = 100_000_000;

/** Own-enumerable declared-field snapshot, read once. Inherited
 * fields are absent, never impersonating a declared mix;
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
    if (e instanceof Error && e.message === "bad_prepaid_cashflow_input")
      throw e;
    bad();
  }
  return out as T;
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

export function evaluatePrepaidCashflow(rawInput: { period: PeriodKey; months_elapsed: number }) {
  const input = snapshotOwn(rawInput, ["period", "months_elapsed"]);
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
export function aggregatePrepaidCashflow(rawCounts: Partial<Record<PeriodKey, number>>) {
  const counts = snapshotOwn(rawCounts, BILLING_PERIODS.map((p) => p.period));
  let subscribers = 0;
  let cash = 0;
  let perMonth = 0;
  for (const p of BILLING_PERIODS) {
    const n = counts[p.period] ?? 0;
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0 || n > MAX_COUNT) bad();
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
